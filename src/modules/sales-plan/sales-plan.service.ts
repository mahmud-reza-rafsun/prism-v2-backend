/* eslint-disable @typescript-eslint/no-explicit-any */
import { SalesPlanStatus } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import {
  assertPointAccess,
  getAllowedPointIds,
  resolvePointId,
  ScopeUser,
} from "../../shared/utils/scope";

// Sales Plan Entry — point + SKU onujayi plan, status ACTIVE/INACTIVE.
// Schema te plan quantity field nai, tai plan bolte SKU coverage bojhay.

const includePoint = {
  distributionPoints: { select: { id: true, name: true, code: true } },
};

const getSalesPlans = async (user: ScopeUser, query: any) => {
  const where: any = {};
  const pointId = query.pointId || query.distributionPointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.pointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) where.pointId = { in: allowed };
  }
  if (query.status) where.status = query.status;
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.salesPlan.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: includePoint,
    }),
    prisma.salesPlan.count({ where }),
  ]);
  // SKU name jog kore deowa (relation nai schema te)
  const skuIds = [...new Set(data.map((d: any) => d.sttSkuId))];
  const skus = await prisma.sttSku.findMany({
    where: { id: { in: skuIds } },
    select: { id: true, name: true, code: true },
  });
  const skuMap = new Map(skus.map((s: any) => [s.id, s]));
  return {
    data: data.map((d: any) => ({ ...d, sttSku: skuMap.get(d.sttSkuId) || null })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const getSalesPlanById = async (user: ScopeUser, id: string) => {
  const plan = await prisma.salesPlan.findUnique({
    where: { id },
    include: includePoint,
  });
  if (!plan) throw new AppError(status.NOT_FOUND, "Sales plan not found");
  await assertPointAccess(user, plan.pointId);
  return plan;
};

const validateStatus = (value: any) => {
  if (
    value !== undefined &&
    value !== SalesPlanStatus.ACTIVE &&
    value !== SalesPlanStatus.INACTIVE
  ) {
    throw new AppError(status.BAD_REQUEST, "status must be ACTIVE or INACTIVE");
  }
  return value;
};

const createSalesPlan = async (user: ScopeUser, payload: any) => {
  const entries: any[] = Array.isArray(payload.entries)
    ? payload.entries
    : [payload];
  const results: any[] = [];
  for (const entry of entries) {
    const pointId = resolvePointId(
      user,
      entry.pointId || entry.distributionPointId || payload.pointId || payload.distributionPointId,
    );
    await assertPointAccess(user, pointId);
    const sttSkuId = entry.sttSkuId || payload.sttSkuId;
    if (!sttSkuId) throw new AppError(status.BAD_REQUEST, "sttSkuId is required");
    const sku = await prisma.sttSku.findUnique({ where: { id: sttSkuId } });
    if (!sku) throw new AppError(status.BAD_REQUEST, `Invalid sttSkuId: ${sttSkuId}`);
    results.push(
      await prisma.salesPlan.create({
        data: {
          pointId,
          sttSkuId,
          status: validateStatus(entry.status) || SalesPlanStatus.ACTIVE,
          effectiveFrom: entry.effectiveFrom
            ? new Date(entry.effectiveFrom)
            : payload.effectiveFrom
              ? new Date(payload.effectiveFrom)
              : null,
          effectiveTo: entry.effectiveTo
            ? new Date(entry.effectiveTo)
            : payload.effectiveTo
              ? new Date(payload.effectiveTo)
              : null,
          createdById: user.id,
        },
        include: includePoint,
      }),
    );
  }
  return results.length === 1 ? results[0] : results;
};

const updateSalesPlan = async (user: ScopeUser, id: string, payload: any) => {
  await getSalesPlanById(user, id);
  const data: any = { updatedById: user.id };
  if (payload.status !== undefined) data.status = validateStatus(payload.status);
  if (payload.effectiveFrom !== undefined)
    data.effectiveFrom = payload.effectiveFrom ? new Date(payload.effectiveFrom) : null;
  if (payload.effectiveTo !== undefined)
    data.effectiveTo = payload.effectiveTo ? new Date(payload.effectiveTo) : null;
  if (payload.sttSkuId) {
    const sku = await prisma.sttSku.findUnique({ where: { id: payload.sttSkuId } });
    if (!sku) throw new AppError(status.BAD_REQUEST, "Invalid sttSkuId");
    data.sttSkuId = payload.sttSkuId;
  }
  const pointId = payload.pointId || payload.distributionPointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    data.pointId = pointId;
  }
  return prisma.salesPlan.update({ where: { id }, data, include: includePoint });
};

const updateSalesPlanStatus = async (
  user: ScopeUser,
  id: string,
  payload: any,
) => {
  const statusValue = validateStatus(payload.status);
  if (!statusValue) throw new AppError(status.BAD_REQUEST, "status is required");
  return updateSalesPlan(user, id, { status: statusValue });
};

export const salesPlanService = {
  getSalesPlans,
  getSalesPlanById,
  createSalesPlan,
  updateSalesPlan,
  updateSalesPlanStatus,
};
