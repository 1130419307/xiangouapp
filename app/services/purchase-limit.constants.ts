/**
 * 限购相关常量与工具
 * 使用 $app 保留命名空间，metafield 仅对本 App 可见，结账 Function 可读取
 */

/** App 拥有的 metafield 命名空间 */
export const PURCHASE_LIMIT_NAMESPACE = "$app";

/** 产品：是否启用活动限购（boolean） */
export const PRODUCT_ENABLED_KEY = "purchase_limit_enabled";

/** 产品：已购买过的买家邮箱列表（JSON 数组，支持访客限购） */
export const PRODUCT_BUYER_EMAILS_KEY = "purchase_limit_buyer_emails";

/** 顾客：已购买的限购产品 GID 列表（JSON） */
export const CUSTOMER_PURCHASED_KEY = "purchase_limit_purchased";

/**
 * 规范化邮箱
 */
export function normalizeEmail(email?: string | null): string {
  return (email || "").trim().toLowerCase();
}

/**
 * 将字符串列表序列化为 metafield JSON
 */
export function serializeStringList(values: string[]): string {
  return JSON.stringify([...new Set(values)]);
}

/**
 * 将产品 GID 列表序列化为 metafield 值
 */
export function serializePurchasedProducts(productIds: string[]): string {
  return serializeStringList(productIds);
}

/**
 * 解析 JSON 字符串数组
 */
export function parseStringList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * 解析顾客已购产品列表
 */
export function parsePurchasedProducts(raw?: string | null): string[] {
  return parseStringList(raw);
}

/**
 * 生成本地审计用的买家标识：优先顾客 ID，否则用邮箱
 */
export function buildBuyerKey(
  customerId?: string | null,
  email?: string | null,
): string | null {
  if (customerId) return customerId;
  const normalized = normalizeEmail(email);
  if (normalized) return `email:${normalized}`;
  return null;
}
