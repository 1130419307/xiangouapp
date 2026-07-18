import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { useEffect } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import {
  listProductsWithLimitStatus,
  setProductsPurchaseLimit,
} from "../services/purchase-limit.server";

/**
 * 加载产品列表及限购开关状态
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const products = await listProductsWithLimitStatus(admin.graphql, 50);

  return {
    products: products.map((product: {
      id: string;
      title: string;
      handle: string;
      status: string;
      featuredImage?: { url?: string; altText?: string } | null;
      purchaseLimitEnabled?: { value?: string } | null;
    }) => ({
      id: product.id,
      title: product.title,
      handle: product.handle,
      status: product.status,
      imageUrl: product.featuredImage?.url ?? null,
      // metafield boolean 在 GraphQL 中以字符串 "true"/"false" 返回
      enabled: product.purchaseLimitEnabled?.value === "true",
    })),
  };
};

/**
 * 切换单个产品的限购开关
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const productId = String(formData.get("productId") || "");
  const enabled = String(formData.get("enabled") || "") === "true";

  if (!productId) {
    return { ok: false, message: "缺少产品 ID" };
  }

  const result = await setProductsPurchaseLimit(admin.graphql, [
    { productId, enabled },
  ]);

  const userErrors = result.data?.metafieldsSet?.userErrors ?? [];
  if (userErrors.length > 0) {
    return {
      ok: false,
      message: userErrors.map((e: { message: string }) => e.message).join("; "),
    };
  }

  return {
    ok: true,
    productId,
    enabled,
    message: enabled ? "已开启限购" : "已关闭限购",
  };
};

export default function Index() {
  const { products } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();

  const isSubmitting =
    ["loading", "submitting"].includes(fetcher.state) &&
    fetcher.formMethod === "POST";

  useEffect(() => {
    if (fetcher.data?.message) {
      shopify.toast.show(fetcher.data.message);
    }
  }, [fetcher.data, shopify]);

  /**
   * 提交限购开关变更
   */
  const toggleLimit = (productId: string, enabled: boolean) => {
    const formData = new FormData();
    formData.set("productId", productId);
    formData.set("enabled", String(enabled));
    fetcher.submit(formData, { method: "POST" });
  };

  return (
    <s-page heading="活动产品限购">
      <s-section heading="规则说明">
        <s-paragraph>
          为产品开启「活动限购」后，结账时将强制执行：
        </s-paragraph>
        <s-unordered-list>
          <s-list-item>每人只能购买一次（按结账邮箱识别，访客也可）</s-list-item>
          <s-list-item>每次只能购买一件</s-list-item>
          <s-list-item>不强制登录</s-list-item>
        </s-unordered-list>
        <s-paragraph>
          首次部署后，请到 Shopify 后台 → 设置 → 结账 → Checkout rules，添加并启用
          「活动产品限购校验」规则，限购才会在结账生效。
        </s-paragraph>
      </s-section>

      <s-section heading="产品列表">
        {products.length === 0 ? (
          <s-paragraph>暂无产品，请先在商店中创建产品。</s-paragraph>
        ) : (
          <s-stack direction="block" gap="base">
            {products.map((product) => {
              // 提交中若正在操作该产品，用乐观状态展示
              const pendingForThis =
                isSubmitting &&
                fetcher.formData?.get("productId") === product.id;
              const displayEnabled = pendingForThis
                ? fetcher.formData?.get("enabled") === "true"
                : product.enabled;

              return (
                <s-box
                  key={product.id}
                  padding="base"
                  borderWidth="base"
                  borderRadius="base"
                  background="subdued"
                >
                  <s-stack direction="inline" gap="base">
                    <s-stack direction="block" gap="small-200">
                      <s-heading>{product.title}</s-heading>
                      <s-paragraph>
                        状态：{product.status} · Handle：{product.handle}
                      </s-paragraph>
                      <s-paragraph>
                        限购：{displayEnabled ? "已开启" : "未开启"}
                      </s-paragraph>
                    </s-stack>
                    <s-button
                      variant={displayEnabled ? "secondary" : "primary"}
                      {...(pendingForThis ? { loading: true } : {})}
                      onClick={() =>
                        toggleLimit(product.id, !displayEnabled)
                      }
                    >
                      {displayEnabled ? "关闭限购" : "开启限购"}
                    </s-button>
                  </s-stack>
                </s-box>
              );
            })}
          </s-stack>
        )}
      </s-section>

      <s-section slot="aside" heading="生效检查清单">
        <s-unordered-list>
          <s-list-item>安装 App 并授权 scopes</s-list-item>
          <s-list-item>部署 Validation Function</s-list-item>
          <s-list-item>在结账规则中启用校验</s-list-item>
          <s-list-item>为活动产品开启限购开关</s-list-item>
        </s-unordered-list>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
