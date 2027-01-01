-- Outlet edit privilege (BM/CX/Super Admin grant) + outlet address/status.
-- Additive migration: existing kono table/field change kora hoyni.
-- OutletStatus enum schema-te age thekei chilo, DB-te na thakle toiri hobe.

DO $$ BEGIN
    CREATE TYPE "OutletStatus" AS ENUM ('ACTIVE', 'INACTIVE');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "outlet_name" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "outlet_name"
    ADD COLUMN IF NOT EXISTS "status" "OutletStatus" NOT NULL DEFAULT 'ACTIVE';

CREATE TABLE "outlet_edit_permission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "grantedBy" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "revokedBy" TEXT,
    "pointId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outlet_edit_permission_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "outlet_edit_permission_userId_revokedAt_idx"
    ON "outlet_edit_permission"("userId", "revokedAt");
CREATE INDEX "outlet_edit_permission_pointId_idx"
    ON "outlet_edit_permission"("pointId");

ALTER TABLE "outlet_edit_permission"
    ADD CONSTRAINT "outlet_edit_permission_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "user"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "outlet_edit_permission"
    ADD CONSTRAINT "outlet_edit_permission_grantedBy_fkey"
    FOREIGN KEY ("grantedBy") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "outlet_edit_permission"
    ADD CONSTRAINT "outlet_edit_permission_pointId_fkey"
    FOREIGN KEY ("pointId") REFERENCES "distribution_points"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
