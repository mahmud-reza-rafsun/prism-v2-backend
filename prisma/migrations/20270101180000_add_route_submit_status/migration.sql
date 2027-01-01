-- Route submit status (Web Entry route Pending -> Submitted)
-- Additive migration: existing kono table/field change kora hoyni.

CREATE TYPE "RouteSubmitState" AS ENUM ('PENDING', 'SUBMITTED');

CREATE TABLE "route_submit_status" (
    "id" TEXT NOT NULL,
    "businessDateId" TEXT NOT NULL,
    "distributionPointId" TEXT NOT NULL,
    "route" INTEGER NOT NULL DEFAULT 0,
    "section" TEXT NOT NULL DEFAULT '',
    "status" "RouteSubmitState" NOT NULL DEFAULT 'PENDING',
    "submittedById" TEXT,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "route_submit_status_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "route_submit_status_businessDateId_distributionPointId_route_section_key"
    ON "route_submit_status"("businessDateId", "distributionPointId", "route", "section");

CREATE INDEX "route_submit_status_businessDateId_distributionPointId_idx"
    ON "route_submit_status"("businessDateId", "distributionPointId");

ALTER TABLE "route_submit_status"
    ADD CONSTRAINT "route_submit_status_businessDateId_fkey"
    FOREIGN KEY ("businessDateId") REFERENCES "business_date"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "route_submit_status"
    ADD CONSTRAINT "route_submit_status_distributionPointId_fkey"
    FOREIGN KEY ("distributionPointId") REFERENCES "distribution_points"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
