/**
 * 限购业务服务：产品 metafield 读写、顾客/邮箱已购记录
 */

import {
  CUSTOMER_PURCHASED_KEY,
  PRODUCT_BUYER_EMAILS_KEY,
  PRODUCT_ENABLED_KEY,
  PURCHASE_LIMIT_NAMESPACE,
  normalizeEmail,
  parsePurchasedProducts,
  parseStringList,
  serializePurchasedProducts,
  serializeStringList,
} from "./purchase-limit.constants";

/** Admin GraphQL 调用签名（与 Shopify App 模板一致） */
type AdminGraphql = (
  query: string,
  options?: { variables?: Record<string, unknown> },
) => Promise<Response>;

export type ProductWithLimitStatus = {
  id: string;
  title: string;
  handle: string;
  status: string;
  featuredImage?: { url?: string; altText?: string } | null;
  purchaseLimitEnabled?: { value?: string } | null;
};

/**
 * 查询最近产品及限购状态（供后台列表使用）
 */
export async function listProductsWithLimitStatus(
  graphql: AdminGraphql,
  first = 50,
): Promise<ProductWithLimitStatus[]> {
  const response = await graphql(
    `#graphql
      query ProductsWithPurchaseLimit($first: Int!) {
        products(first: $first, sortKey: UPDATED_AT, reverse: true) {
          nodes {
            id
            title
            handle
            status
            featuredImage {
              url
              altText
            }
            purchaseLimitEnabled: metafield(
              namespace: "$app"
              key: "purchase_limit_enabled"
            ) {
              value
            }
          }
        }
      }`,
    { variables: { first } },
  );

  const json = await response.json();
  return json.data?.products?.nodes ?? [];
}

/**
 * 批量设置产品限购开关
 */
export async function setProductsPurchaseLimit(
  graphql: AdminGraphql,
  updates: { productId: string; enabled: boolean }[],
) {
  const metafields = updates.map(({ productId, enabled }) => ({
    ownerId: productId,
    namespace: PURCHASE_LIMIT_NAMESPACE,
    key: PRODUCT_ENABLED_KEY,
    type: "boolean",
    value: enabled ? "true" : "false",
  }));

  const response = await graphql(
    `#graphql
      mutation SetPurchaseLimitMetafields($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            key
            value
          }
          userErrors {
            field
            message
          }
        }
      }`,
    { variables: { metafields } },
  );

  return response.json();
}

/**
 * 读取顾客已购限购产品列表
 */
export async function getCustomerPurchasedProducts(
  graphql: AdminGraphql,
  customerId: string,
): Promise<string[]> {
  const response = await graphql(
    `#graphql
      query CustomerPurchasedProducts($id: ID!) {
        customer(id: $id) {
          id
          metafield(namespace: "$app", key: "purchase_limit_purchased") {
            value
          }
        }
      }`,
    { variables: { id: customerId } },
  );

  const json = await response.json();
  return parsePurchasedProducts(json.data?.customer?.metafield?.value);
}

/**
 * 将新购买的限购产品合并写入顾客 metafield
 */
export async function appendCustomerPurchasedProducts(
  graphql: AdminGraphql,
  customerId: string,
  productIds: string[],
) {
  if (!customerId || productIds.length === 0) {
    return null;
  }

  const existing = await getCustomerPurchasedProducts(graphql, customerId);
  const merged = serializePurchasedProducts([...existing, ...productIds]);

  const response = await graphql(
    `#graphql
      mutation AppendCustomerPurchased($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            value
          }
          userErrors {
            field
            message
          }
        }
      }`,
    {
      variables: {
        metafields: [
          {
            ownerId: customerId,
            namespace: PURCHASE_LIMIT_NAMESPACE,
            key: CUSTOMER_PURCHASED_KEY,
            type: "json",
            value: merged,
          },
        ],
      },
    },
  );

  return response.json();
}

/**
 * 把买家邮箱追加到限购产品的已购邮箱列表（支持访客「每人一次」）
 */
export async function appendBuyerEmailToProducts(
  graphql: AdminGraphql,
  productIds: string[],
  email: string,
) {
  const normalized = normalizeEmail(email);
  if (!normalized || productIds.length === 0) {
    return null;
  }

  const metafields: Array<{
    ownerId: string;
    namespace: string;
    key: string;
    type: string;
    value: string;
  }> = [];

  for (const productId of productIds) {
    const response = await graphql(
      `#graphql
        query ProductBuyerEmails($id: ID!) {
          product(id: $id) {
            id
            metafield(namespace: "$app", key: "purchase_limit_buyer_emails") {
              value
            }
          }
        }`,
      { variables: { id: productId } },
    );
    const json = await response.json();
    const existing = parseStringList(
      json.data?.product?.metafield?.value,
    ).map(normalizeEmail);

    metafields.push({
      ownerId: productId,
      namespace: PURCHASE_LIMIT_NAMESPACE,
      key: PRODUCT_BUYER_EMAILS_KEY,
      type: "json",
      value: serializeStringList([...existing, normalized]),
    });
  }

  const response = await graphql(
    `#graphql
      mutation AppendProductBuyerEmails($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            value
          }
          userErrors {
            field
            message
          }
        }
      }`,
    { variables: { metafields } },
  );

  return response.json();
}

type OrderLineItem = {
  product_id?: number | string;
  product?: { admin_graphql_api_id?: string };
};

/**
 * 从订单行中筛出开启了限购的产品 ID
 */
export async function filterLimitedProductIdsFromLineItems(
  graphql: AdminGraphql,
  lineItems: OrderLineItem[],
): Promise<string[]> {
  const productGids = [
    ...new Set(
      lineItems
        .map((item) => {
          if (item.product?.admin_graphql_api_id) {
            return item.product.admin_graphql_api_id;
          }
          if (item.product_id) {
            return `gid://shopify/Product/${item.product_id}`;
          }
          return null;
        })
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  if (productGids.length === 0) {
    return [];
  }

  const limitedIds: string[] = [];

  for (const productId of productGids) {
    const response = await graphql(
      `#graphql
        query ProductLimitEnabled($id: ID!) {
          product(id: $id) {
            id
            metafield(namespace: "$app", key: "purchase_limit_enabled") {
              value
            }
          }
        }`,
      { variables: { id: productId } },
    );
    const json = await response.json();
    if (json.data?.product?.metafield?.value === "true") {
      limitedIds.push(productId);
    }
  }

  return limitedIds;
}
