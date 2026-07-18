/*
  Warnings:

  - Added the required column `buyerKey` to the `PurchaseLimitRecord` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PurchaseLimitRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "buyerKey" TEXT NOT NULL,
    "customerId" TEXT,
    "email" TEXT,
    "productId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_PurchaseLimitRecord" ("createdAt", "customerId", "email", "id", "orderId", "productId", "shop") SELECT "createdAt", "customerId", "email", "id", "orderId", "productId", "shop" FROM "PurchaseLimitRecord";
DROP TABLE "PurchaseLimitRecord";
ALTER TABLE "new_PurchaseLimitRecord" RENAME TO "PurchaseLimitRecord";
CREATE INDEX "PurchaseLimitRecord_shop_productId_idx" ON "PurchaseLimitRecord"("shop", "productId");
CREATE INDEX "PurchaseLimitRecord_shop_email_idx" ON "PurchaseLimitRecord"("shop", "email");
CREATE UNIQUE INDEX "PurchaseLimitRecord_shop_buyerKey_productId_key" ON "PurchaseLimitRecord"("shop", "buyerKey", "productId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
