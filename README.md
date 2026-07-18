# 活动产品限购 App（Shopify）

实现活动产品限购：**每人只能购买一次，每次只能购买一件**。

## 功能概览

| 能力 | 实现方式 |
|------|----------|
| 每次限购 1 件 | Cart & Checkout Validation Function |
| 每人限购 1 次 | 按结账邮箱（产品已购邮箱列表）+ 登录顾客 metafield |
| 标记活动产品 | App 后台开关（产品 metafield） |
| 访客购买 | 支持；不强制登录 |

## 目录结构

```
purchase-limit-app/
├── app/
│   ├── routes/
│   │   ├── app._index.tsx              # 后台：开关限购
│   │   ├── app.additional.tsx          # 使用说明
│   │   └── webhooks.orders.create.tsx  # 记录已购
│   └── services/purchase-limit.*       # 限购业务逻辑
└── extensions/
    └── purchase-limit-validation/      # 结账校验 Function
```

## 快速开始

### 1. 安装依赖

```bash
cd purchase-limit-app
npm install
```

### 2. 初始化数据库

```bash
npx prisma migrate dev --name purchase-limit
```

### 3. 关联 Shopify Partner 应用并启动

在终端交互运行（需登录 Shopify Partners）：

```bash
npm run dev
```

按 CLI 提示选择组织、创建/关联 App、选择开发店。

### 4. 启用结账校验（重要）

1. 打开开发店后台 → **设置 → 结账**
2. 在 **Checkout rules** 中添加 **活动产品限购校验**
3. 点击 **Activate** 并保存

不启用此规则时，Function 不会拦截结账。

### 5. 标记活动产品

打开嵌入式 App「活动限购」页，对需要限购的产品点击 **开启限购**。

## 校验规则（顾客侧）

1. 同一限购产品数量合计不能超过 1
2. 结账邮箱若已在该产品「已购邮箱」列表中，则禁止再次购买
3. 已登录顾客若 metafield 已记录买过该产品，同样禁止

## 权限（scopes）

- `write_products`：写入产品限购 metafield
- `read_customers` / `write_customers`：读写顾客已购列表
- `read_orders`：处理订单时查询产品限购状态

## 注意事项

- **身份识别**：主要按结账邮箱；换邮箱可绕过「每人一次」
- **邮箱列表体积**：产品 metafield 有大小上限，超大规模活动需另案设计
- **Checkout Validation Function**：需店铺支持该能力（部署前请在目标店验证）
- 生产环境建议将 Prisma 从 SQLite 换成 Postgres / MySQL

## 本地命令

```bash
npm run dev       # 开发预览
npm run deploy    # 部署 App + Function 到 Shopify
npm run setup     # prisma generate + migrate
```
