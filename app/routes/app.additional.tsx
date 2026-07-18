import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

/**
 * 使用说明页：如何启用结账校验与限购规则
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export default function AdditionalPage() {
  return (
    <s-page heading="使用说明">
      <s-section heading="限购如何工作">
        <s-unordered-list>
          <s-list-item>
            后台为活动产品开启「限购」后，会写入产品 metafield。
          </s-list-item>
          <s-list-item>
            结账时 Function 校验：数量超过 1，或结账邮箱 / 登录顾客已买过，则拦截。
          </s-list-item>
          <s-list-item>
            订单创建后，Webhook 把邮箱写入产品「已购邮箱」列表，并（若有）更新顾客已购记录。
          </s-list-item>
        </s-unordered-list>
      </s-section>

      <s-section heading="启用结账规则">
        <s-paragraph>
          部署 Function 后，打开 Shopify 后台 → 设置 → 结账 → Checkout rules →
          添加「活动产品限购校验」并激活。未激活时限购不会生效。
        </s-paragraph>
      </s-section>

      <s-section heading="注意事项">
        <s-unordered-list>
          <s-list-item>
            「每人一次」主要按结账邮箱识别，不强制登录。
          </s-list-item>
          <s-list-item>
            换邮箱可以绕过限购；如需更严防刷可再叠加手机号验证等方案。
          </s-list-item>
          <s-list-item>
            单个产品已购邮箱列表有 metafield 体积上限，超大规模活动需另行拆分方案。
          </s-list-item>
        </s-unordered-list>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
