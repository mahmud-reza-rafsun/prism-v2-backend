-- Sales Plan SKU on/off control (point + source) + stock transfer log.
-- Additive migration: existing kono table/field change kora hoyni.

CREATE TYPE "SalesPlanSource" AS ENUM ('SHIPMENT', 'SSS', 'ROUTE_WISE_STT', 'ROUTE_WISE_STT_MEMO');

CREATE TABLE "sales_plan_sku_control" (
    "id" TEXT NOT NULL,
    "pointId" TEXT NOT NULL,
    "source" "SalesPlanSource" NOT NULL,
    "sttSkuId" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "sales_plan_sku_control_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "sales_plan_sku_control_pointId_source_sttSkuId_key"
    ON "sales_plan_sku_control"("pointId", "source", "sttSkuId");
CREATE INDEX "sales_plan_sku_control_pointId_source_idx"
    ON "sales_plan_sku_control"("pointId", "source");

CREATE TABLE "stock_transfer_log" (
    "id" TEXT NOT NULL,
    "fromPointId" TEXT NOT NULL,
    "fromPointName" TEXT NOT NULL,
    "toPointId" TEXT NOT NULL,
    "toPointName" TEXT NOT NULL,
    "sttSkuId" TEXT NOT NULL,
    "sttSkuName" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "transferredById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_transfer_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "stock_transfer_log_fromPointId_createdAt_idx"
    ON "stock_transfer_log"("fromPointId", "createdAt");
CREATE INDEX "stock_transfer_log_toPointId_createdAt_idx"
    ON "stock_transfer_log"("toPointId", "createdAt");

CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "userName" TEXT,
    "userRole" TEXT,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" TEXT,
    "pointId" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "audit_log_module_createdAt_idx" ON "audit_log"("module", "createdAt");
CREATE INDEX "audit_log_userId_createdAt_idx" ON "audit_log"("userId", "createdAt");
CREATE INDEX "audit_log_pointId_createdAt_idx" ON "audit_log"("pointId", "createdAt");
