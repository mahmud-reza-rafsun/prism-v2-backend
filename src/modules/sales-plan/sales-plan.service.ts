/* eslint-disable @typescript-eslint/no-explicit-any */
import { SalesPlanSource, SalesPlanStatus } from "@prisma/client";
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
import {
  parseSalesPlanSource,
  SHIPMENT_ORDER_SOURCE,
} from "../../shared/utils/sku-control";
import { writeAuditLog } from "../../shared/utils/audit-log";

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

// ---------- Sales Plan SKU on/off control (by point + source) ----------
// Dropdown source: SHIPMENT / SSS / ROUTE_WISE_STT / ROUTE_WISE_STT_MEMO /
// SHIPMENT_ORDER (Shipment Order entry, ShipmentSku list)
// Row na thakle SKU default ON. Edit shudhu BM / CX Admin / Super Admin
// (route e enforce), baki role view.

const resolveSource = (value: any): SalesPlanSource => {
  const source = parseSalesPlanSource(value);
  if (!source) {
    throw new AppError(
      status.BAD_REQUEST,
      "source must be SHIPMENT, SSS, ROUTE_WISE_STT, ROUTE_WISE_STT_MEMO or SHIPMENT_ORDER",
    );
  }
  return source;
};

const getSkuControls = async (user: ScopeUser, query: any) => {
  const source = resolveSource(query.source);
  const pointId = resolvePointId(
    user,
    query.pointId || query.distributionPointId,
  );
  const point = await assertPointAccess(user, pointId);
  // SHIPMENT_ORDER source e ShipmentSku list, baki source e SttSku list
  const skuQuery =
    source === SHIPMENT_ORDER_SOURCE
      ? prisma.shipmentSku
          .findMany({
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
              code: true,
              packSize: true,
              isActive: true,
            },
          })
          .then((rows: any[]) =>
            rows.map((row) => ({ ...row, brand: null, family: null })),
          )
      : prisma.sttSku.findMany({
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            code: true,
            packSize: true,
            isActive: true,
            brand: { select: { id: true, name: true } },
            family: { select: { id: true, name: true } },
          },
        });
  const [skus, controls] = await Promise.all([
    skuQuery,
    prisma.salesPlanSkuControl.findMany({
      where: { pointId, source },
    }),
  ]);
  const controlMap = new Map(controls.map((c: any) => [c.sttSkuId, c]));
  const editorIds = [
    ...new Set(controls.map((c: any) => c.updatedById).filter(Boolean)),
  ];
  const editors = editorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: editorIds } },
        select: { id: true, name: true, email: true, role: true },
      })
    : [];
  const editorMap = new Map(editors.map((e: any) => [e.id, e]));
  const data = skus.map((sku: any) => {
    const control = controlMap.get(sku.id);
    return {
      sttSkuId: sku.id,
      skuName: sku.name,
      skuCode: sku.code,
      packSize: sku.packSize,
      brand: sku.brand?.name || "",
      family: sku.family?.name || "",
      isEnabled: control ? control.isEnabled : true,
      lastEditedAt: control ? control.updatedAt : null,
      lastEditedBy: control?.updatedById
        ? editorMap.get(control.updatedById) || null
        : null,
    };
  });
  const lastEdited = controls.length
    ? controls.reduce((a: any, b: any) =>
        new Date(a.updatedAt) > new Date(b.updatedAt) ? a : b,
      )
    : null;
  return {
    point: { id: point.id, name: point.name, code: point.code },
    source,
    data,
    summary: {
      totalSku: data.length,
      onCount: data.filter((d: any) => d.isEnabled).length,
      offCount: data.filter((d: any) => !d.isEnabled).length,
      lastEditedAt: lastEdited ? lastEdited.updatedAt : null,
      lastEditedBy: lastEdited?.updatedById
        ? editorMap.get(lastEdited.updatedById) || null
        : null,
    },
  };
};

const updateSkuControl = async (user: ScopeUser, payload: any) => {
  const source = resolveSource(payload.source);
  const pointId = resolvePointId(
    user,
    payload.pointId || payload.distributionPointId,
  );
  await assertPointAccess(user, pointId);
  const entries: any[] = Array.isArray(payload.entries)
    ? payload.entries
    : [payload];
  const results: any[] = [];
  for (const entry of entries) {
    const sttSkuId = entry.sttSkuId || entry.skuId;
    if (!sttSkuId) throw new AppError(status.BAD_REQUEST, "sttSkuId is required");
    if (typeof entry.isEnabled !== "boolean") {
      throw new AppError(status.BAD_REQUEST, "isEnabled must be true or false");
    }
    // SHIPMENT_ORDER source e id ta ShipmentSku er, baki te SttSku er
    const sku =
      source === SHIPMENT_ORDER_SOURCE
        ? await prisma.shipmentSku.findUnique({ where: { id: sttSkuId } })
        : await prisma.sttSku.findUnique({ where: { id: sttSkuId } });
    if (!sku) throw new AppError(status.BAD_REQUEST, `Invalid sttSkuId: ${sttSkuId}`);
    const before = await prisma.salesPlanSkuControl.findUnique({
      where: { pointId_source_sttSkuId: { pointId, source, sttSkuId } },
    });
    const saved = await prisma.salesPlanSkuControl.upsert({
      where: { pointId_source_sttSkuId: { pointId, source, sttSkuId } },
      create: {
        pointId,
        source,
        sttSkuId,
        isEnabled: entry.isEnabled,
        updatedById: user.id,
      },
      update: { isEnabled: entry.isEnabled, updatedById: user.id },
    });
    await writeAuditLog(user, {
      action: entry.isEnabled ? "SKU_ON" : "SKU_OFF",
      module: "SALES_PLAN",
      entity: "SalesPlanSkuControl",
      entityId: saved.id,
      pointId,
      details: {
        source,
        sttSkuId,
        skuName: sku.name,
        before: before ? before.isEnabled : true,
        after: entry.isEnabled,
      },
    });
    results.push({
      ...saved,
      skuName: sku.name,
      lastEditedAt: saved.updatedAt,
      lastEditedById: user.id,
    });
  }
  return results.length === 1 ? results[0] : results;
};

export const salesPlanService = {
  getSkuControls,
  updateSkuControl,
  getSalesPlans,
  getSalesPlanById,
  createSalesPlan,
  updateSalesPlan,
  updateSalesPlanStatus,
};
