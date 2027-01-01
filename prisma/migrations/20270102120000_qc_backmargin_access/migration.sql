-- QC module + Back Margin letter + User Access Review
-- + Sales Plan SKU control e SHIPMENT_ORDER source
-- + ByOutletStt retailerCode unique -> composite unique.
-- Additive migration: existing data noshto hobe na. ByOutletStt te
-- age retailerCode ekla unique chilo, tai composite unique
-- (retailerCode, businessDateId, sttSkuId) te conflict asha somvob na.

-- Sales Plan SKU on/off: Shipment Order (ShipmentSku) source
ALTER TYPE "SalesPlanSource" ADD VALUE 'SHIPMENT_ORDER';

CREATE TYPE "BackMarginLetterStatus" AS ENUM ('UPLOADED', 'APPROVED', 'REJECTED');
CREATE TYPE "UserAccessReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- QC: shipment order vs received check
CREATE TABLE "qc_shipment_order" (
    "id" TEXT NOT NULL,
    "pointId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "skuId" TEXT NOT NULL,
    "orderQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receivedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "enteredById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "qc_shipment_order_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "qc_shipment_order_pointId_date_skuId_key"
    ON "qc_shipment_order"("pointId", "date", "skuId");
CREATE INDEX "qc_shipment_order_pointId_date_idx"
    ON "qc_shipment_order"("pointId", "date");
CREATE INDEX "qc_shipment_order_date_idx"
    ON "qc_shipment_order"("date");

-- QC: data entry (sales / stock / memo qty)
CREATE TABLE "qc_entry" (
    "id" TEXT NOT NULL,
    "pointId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "routeId" TEXT NOT NULL DEFAULT '',
    "skuId" TEXT NOT NULL,
    "salesQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stockQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "memoQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "enteredById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "qc_entry_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "qc_entry_pointId_date_routeId_skuId_key"
    ON "qc_entry"("pointId", "date", "routeId", "skuId");
CREATE INDEX "qc_entry_pointId_date_idx"
    ON "qc_entry"("pointId", "date");
CREATE INDEX "qc_entry_date_idx"
    ON "qc_entry"("date");

-- Back Margin letter (file DB te base64)
CREATE TABLE "back_margin_letter" (
    "id" TEXT NOT NULL,
    "houseId" TEXT,
    "pointId" TEXT,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT,
    "contentBase64" TEXT,
    "mimeType" TEXT,
    "fileSize" INTEGER,
    "marginRate" DOUBLE PRECISION,
    "uploadedById" TEXT,
    "status" "BackMarginLetterStatus" NOT NULL DEFAULT 'UPLOADED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "back_margin_letter_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "back_margin_letter_year_month_idx"
    ON "back_margin_letter"("year", "month");
CREATE INDEX "back_margin_letter_pointId_year_month_idx"
    ON "back_margin_letter"("pointId", "year", "month");
CREATE INDEX "back_margin_letter_houseId_year_month_idx"
    ON "back_margin_letter"("houseId", "year", "month");

-- User Access Review
CREATE TABLE "user_access_review" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reviewerId" TEXT,
    "status" "UserAccessReviewStatus" NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "user_access_review_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "user_access_review_userId_createdAt_idx"
    ON "user_access_review"("userId", "createdAt");
CREATE INDEX "user_access_review_status_idx"
    ON "user_access_review"("status");

-- ByOutletStt: ek outlet ek-i din e ekadhik SKU thakte parbe.
-- Sudhu index bodlano hocche, kono row delete/update hocche na.
DROP INDEX IF EXISTS "by_outlet_stt_retailerCode_key";
CREATE UNIQUE INDEX "by_outlet_stt_retailerCode_businessDateId_sttSkuId_key"
    ON "by_outlet_stt"("retailerCode", "businessDateId", "sttSkuId");
