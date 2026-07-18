/**
 * 类型占位：运行 `shopify app function typegen` 后会被正式生成文件覆盖。
 */

export type CartValidationsGenerateRunInput = {
  cart: {
    buyerIdentity?: {
      email?: string | null;
      isAuthenticated?: boolean;
      customer?: {
        id?: string;
        metafield?: { value?: string } | null;
      } | null;
    } | null;
    lines: Array<{
      id: string;
      quantity: number;
      merchandise: {
        __typename: string;
        id?: string;
        product?: {
          id: string;
          title?: string;
          metafield?: { value?: string } | null;
          limitEnabled?: { value?: string } | null;
          buyerEmails?: { value?: string } | null;
        };
      };
    }>;
  };
};

export type CartValidationsGenerateRunResult = {
  operations: Array<{
    validationAdd: {
      errors: Array<{ message: string; target: string }>;
    };
  }>;
};
