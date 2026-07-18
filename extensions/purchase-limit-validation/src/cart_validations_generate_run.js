// @ts-check

/**
 * 活动产品限购校验（Cart & Checkout Validation Function）
 *
 * 规则：
 * 1. 限购产品每次只能买 1 件（quantity <= 1）
 * 2. 限购产品每人只能买一次：
 *    - 已登录：看顾客 metafield 已购产品列表
 *    - 访客/任意买家：看结账邮箱是否在产品「已购邮箱」列表中
 * 3. 不强制登录；未填邮箱时仅校验数量（邮箱在结账流程中填写后会再次校验）
 *
 * @typedef {import("../generated/api").CartValidationsGenerateRunInput} CartValidationsGenerateRunInput
 * @typedef {import("../generated/api").CartValidationsGenerateRunResult} CartValidationsGenerateRunResult
 */

/**
 * 规范化邮箱，便于比对
 * @param {string | null | undefined} email
 * @returns {string}
 */
function normalizeEmail(email) {
  return (email || "").trim().toLowerCase();
}

/**
 * 解析 JSON 字符串数组 metafield
 * @param {string | null | undefined} raw
 * @returns {string[]}
 */
function parseJsonStringArray(raw) {
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map(String);
    }
  } catch {
    // 忽略损坏数据
  }

  return [];
}

/**
 * cart.validations.generate.run 入口
 * @param {CartValidationsGenerateRunInput} input
 * @returns {CartValidationsGenerateRunResult}
 */
export function cartValidationsGenerateRun(input) {
  /** @type {{ message: string, target: string }[]} */
  const errors = [];

  const buyerIdentity = input.cart.buyerIdentity;
  const buyerEmail = normalizeEmail(buyerIdentity?.email);
  const purchasedProductIds = new Set(
    parseJsonStringArray(buyerIdentity?.customer?.metafield?.value),
  );

  /**
   * 汇总限购产品数量，并带上该产品已购邮箱列表
   * @type {Map<string, { title: string, quantity: number, buyerEmails: Set<string> }>}
   */
  const limitedProductTotals = new Map();

  for (const line of input.cart.lines) {
    const merchandise = line.merchandise;

    if (merchandise.__typename !== "ProductVariant") {
      continue;
    }

    const product = merchandise.product;
    // 兼容旧字段名 metafield / 新别名 limitEnabled
    const enabledValue =
      product.limitEnabled?.value ?? product.metafield?.value;
    const isLimited = enabledValue === "true";

    if (!isLimited) {
      continue;
    }

    const productId = product.id;
    const buyerEmails = new Set(
      parseJsonStringArray(product.buyerEmails?.value).map(normalizeEmail),
    );
    const existing = limitedProductTotals.get(productId);

    if (existing) {
      existing.quantity += line.quantity;
    } else {
      limitedProductTotals.set(productId, {
        title: product.title || "该活动产品",
        quantity: line.quantity,
        buyerEmails,
      });
    }
  }

  if (limitedProductTotals.size === 0) {
    return {
      operations: [{ validationAdd: { errors } }],
    };
  }

  for (const [productId, info] of limitedProductTotals.entries()) {
    // 规则：一次只能买 1 件
    if (info.quantity > 1) {
      errors.push({
        message: `「${info.title}」为活动限购产品，每次只能购买 1 件。`,
        target: "cart",
      });
    }

    // 规则：每人只能购买一次（登录顾客）
    const boughtAsCustomer = purchasedProductIds.has(productId);

    // 规则：每人只能购买一次（按结账邮箱，覆盖访客）
    const boughtAsEmail =
      buyerEmail !== "" && info.buyerEmails.has(buyerEmail);

    if (boughtAsCustomer || boughtAsEmail) {
      errors.push({
        message: `「${info.title}」每人限购一次，您此前已购买过该产品。`,
        target: "cart",
      });
    }
  }

  return {
    operations: [{ validationAdd: { errors } }],
  };
}
