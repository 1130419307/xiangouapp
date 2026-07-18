import type { ActionFunctionArgs } from "react-router";
import db from "../db.server";
import { authenticate } from "../shopify.server";
import {
  buildBuyerKey,
  normalizeEmail,
} from "../services/purchase-limit.constants";
import {
  appendBuyerEmailToProducts,
  appendCustomerPurchasedProducts,
  filterLimitedProductIdsFromLineItems,
} from "../services/purchase-limit.server";

/**
 * 订单创建 Webhook：
 * 1. 筛出订单中的限购产品
 * 2. 有顾客则写入顾客 metafield
 * 3. 有邮箱则写入产品「已购邮箱」列表（访客也可限购一次）
 * 4. 落库 PurchaseLimitRecord 便于后台排查
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, payload, admin } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  if (!admin) {
    return new Response();
  }

  const order = payload as {
    admin_graphql_api_id?: string;
    id?: number | string;
    email?: string;
    customer?: { id?: number | string; admin_graphql_api_id?: string; email?: string };
    line_items?: Array<{
      product_id?: number | string;
      product?: { admin_graphql_api_id?: string };
      quantity?: number;
    }>;
  };

  const customerNumericId = order.customer?.id;
  const customerId =
    order.customer?.admin_graphql_api_id ||
    (customerNumericId
      ? `gid://shopify/Customer/${customerNumericId}`
      : null);

  const email = normalizeEmail(order.email || order.customer?.email);
  const buyerKey = buildBuyerKey(customerId, email);

  if (!buyerKey) {
    // 既无顾客也无邮箱，无法记录「每人一次」
    console.log("Skip purchase-limit record: no customer and no email");
    return new Response();
  }

  const lineItems = order.line_items ?? [];
  const limitedProductIds = await filterLimitedProductIdsFromLineItems(
    admin.graphql,
    lineItems,
  );

  if (limitedProductIds.length === 0) {
    return new Response();
  }

  // 登录顾客：写入顾客已购产品列表
  if (customerId) {
    await appendCustomerPurchasedProducts(
      admin.graphql,
      customerId,
      limitedProductIds,
    );
  }

  // 有邮箱：写入产品已购邮箱列表（访客复购靠此拦截）
  if (email) {
    await appendBuyerEmailToProducts(
      admin.graphql,
      limitedProductIds,
      email,
    );
  }

  const orderId =
    order.admin_graphql_api_id ||
    (order.id ? `gid://shopify/Order/${order.id}` : "unknown");

  for (const productId of limitedProductIds) {
    try {
      await db.purchaseLimitRecord.upsert({
        where: {
          shop_buyerKey_productId: {
            shop,
            buyerKey,
            productId,
          },
        },
        create: {
          shop,
          buyerKey,
          customerId: customerId ?? null,
          email: email || null,
          productId,
          orderId,
        },
        update: {
          orderId,
          customerId: customerId ?? null,
          email: email || null,
        },
      });
    } catch (error) {
      console.error("Failed to upsert PurchaseLimitRecord", error);
    }
  }

  return new Response();
};
