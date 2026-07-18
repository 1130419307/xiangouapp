-- CreateTable
CREATE TABLE "PurchaseLimitRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "email" TEXT,
    "productId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "PurchaseLimitRecord_shop_productId_idx" ON "PurchaseLimitRecord"("shop", "productId");

-- CreateIndex
CREATE INDEX "PurchaseLimitRecord_shop_email_idx" ON "PurchaseLimitRecord"("shop", "email");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseLimitRecord_shop_customerId_productId_key" ON "PurchaseLimitRecord"("shop", "customerId", "productId");
