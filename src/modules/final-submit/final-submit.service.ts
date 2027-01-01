/* eslint-disable @typescript-eslint/no-explicit-any */
import { FinalSubmitStatus, Role, RouteSubmitState } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import {
  assertPointAccess,
  getAllowedPointIds,
  resolvePointId,
  ScopeUser,
  toFloat,
  toInt,
} from "../../shared/utils/scope";

// Final Submit flow:
// 1. Route gulo Web Entry theke Submitted hobe (RouteSubmitStatus)
// 2. Point Final Submit page theke submit dile puro point submit —
//    sob route Submitted na hole point submit hobe na (BM/SA/ADMIN bypass)
// 3. FinalSubmit PENDING toiri hoy, BM portal e dekha jay
// 4. BM (nijer house er point) / SUPER_ADMIN / ADMIN approve korle COMPLETED,
//    reject korle abar PENDING e ferot (schema te REJECTED enum nai)

const includePoint = {
  distributionPoint: {
    select: { id: true, name: true, code: true, distributionHouseId: true },
  },
  businessDate: { select: { id: true, businessDate: true } },
};

// Date+point er sales theke STT total + value hisab
const computeSalesTotals = async (businessDateId: string, pointId: string) => {
  const rows = await prisma.byOutletStt.findMany({
    where: { businessDateId, distributionPointId: pointId },
    include: { sttSku: { include: { retailerPrice: true } } },
  });
  const pointPrice = await prisma.retailerPrice.findFirst({
    where: { distributionPointId: pointId },
    orderBy: { updatedAt: "desc" },
  });
  let sttTotal = 0;
  let memoTotal = 0;
  let value = 0;
  for (const row of rows) {
    sttTotal += row.stt;
    memoTotal += row.memo;
    const price = row.sttSku?.retailerPrice?.price ?? pointPrice?.price ?? 0;
    value += row.stt * toFloat(price);
  }
  // Brand wise entry outlet row chara route wise e thake — seta-o jog
  const routeWise = await prisma.routeWiseStt.findMany({
    where: { businessDateId, distributionPointId: pointId },
  });
  const routeWiseTotal = routeWise.reduce(
    (sum: number, r: any) => sum + r.totalStt,
    0,
  );
  if (routeWiseTotal > sttTotal) {
    sttTotal = routeWiseTotal;
    if (value === 0 && pointPrice) value = sttTotal * toFloat(pointPrice.price);
  }
  return { sttTotal, memoTotal, value, outletEntries: rows.length };
};

const enrich = async (rows: any[]) => {
  const result: any[] = [];
  for (const row of rows) {
    const totals = await computeSalesTotals(
      row.businessDateId,
      row.distributionPointId,
    );
    result.push({ ...row, sttTotal: totals.sttTotal, memoTotal: totals.memoTotal });
  }
  return result;
};

const getFinalSubmits = async (user: ScopeUser, query: any) => {
  const where: any = {};
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointId = pointId;
  } else {
    // BM nijer house er sob point dekhbe (scope helper diye), global sob
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) where.distributionPointId = { in: allowed };
  }
  if (query.businessDateId) where.businessDateId = query.businessDateId;
  if (query.status) where.status = query.status;
  if (query.date) {
    const parsed = new Date(query.date);
    if (!Number.isNaN(parsed.getTime())) {
      const dayStart = new Date(parsed.toISOString().slice(0, 10));
      where.date = {
        gte: dayStart,
        lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000),
      };
    }
  }
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.finalSubmit.findMany({
      where,
      skip,
      take,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: includePoint,
    }),
    prisma.finalSubmit.count({ where }),
  ]);
  return {
    data: await enrich(data),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const getFinalSubmitById = async (user: ScopeUser, id: string) => {
  const row = await prisma.finalSubmit.findUnique({
    where: { id },
    include: includePoint,
  });
  if (!row) throw new AppError(status.NOT_FOUND, "Final submit not found");
  await assertPointAccess(user, row.distributionPointId);
  const [enriched] = await enrich([row]);
  return enriched;
};

// Sob route Submitted kina check — point submit er age
const assertAllRoutesSubmitted = async (
  businessDateId: string,
  pointId: string,
) => {
  const outlets = await prisma.outlet.findMany({
    where: { distributionPointsId: pointId },
    select: { routeNumber: true, section: true },
  });
  if (outlets.length === 0) return;
  const routeKeys = new Map<string, { route: number; section: string }>();
  for (const outlet of outlets) {
    const route = toInt(outlet.routeNumber);
    const section = outlet.section || "";
    routeKeys.set(`${route}|${section}`, { route, section });
  }
  const statuses = await prisma.routeSubmitStatus.findMany({
    where: { businessDateId, distributionPointId: pointId },
  });
  const submittedKeys = new Set(
    statuses
      .filter((s: any) => s.status === RouteSubmitState.SUBMITTED)
      .map((s: any) => `${s.route}|${s.section}`),
  );
  const pending = [...routeKeys.entries()]
    .filter(([key]) => !submittedKeys.has(key))
    .map(([, value]) => value);
  if (pending.length > 0) {
    throw new AppError(
      status.BAD_REQUEST,
      `Sob route submitted na — pending route: ${pending
        .map((r) => `${r.route || ""}${r.section || ""}`)
        .join(", ")}. Age Web Entry theke route final submit korun.`,
    );
  }
};

const createFinalSubmit = async (user: ScopeUser, payload: any) => {
  // Business date resolve (id ba date)
  let businessDate: any = null;
  if (payload.businessDateId) {
    businessDate = await prisma.businessDate.findUnique({
      where: { id: payload.businessDateId },
    });
  } else if (payload.date) {
    const parsed = new Date(payload.date);
    if (!Number.isNaN(parsed.getTime())) {
      const dayStart = new Date(parsed.toISOString().slice(0, 10));
      businessDate = await prisma.businessDate.findFirst({
        where: {
          businessDate: {
            gte: dayStart,
            lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000),
          },
        },
      });
    }
  }
  if (!businessDate) {
    throw new AppError(status.NOT_FOUND, "Business date not found");
  }
  const pointId = resolvePointId(
    user,
    payload.distributionPointId || payload.pointId,
  );
  const point = await assertPointAccess(user, pointId);
  const section = String(payload.sectionId || payload.section || "A");

  // Route check — BM/SUPER_ADMIN/ADMIN bypass korte parbe
  const canBypass = ([Role.BUSINESS_MANAGER, Role.SUPER_ADMIN, Role.ADMIN] as Role[]).includes(
    user.role,
  );
  if (!canBypass) {
    await assertAllRoutesSubmitted(businessDate.id, pointId);
  }

  const totals = await computeSalesTotals(businessDate.id, pointId);
  const value =
    payload.value !== undefined ? toFloat(payload.value) : totals.value;
  const dateKey = new Date(businessDate.businessDate)
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");
  const sttNumber =
    payload.sttNumber || `FS-${dateKey}-${pointId.slice(0, 8)}-${section}`;

  // Web entry SSS chain e banano AUTO draft thakle seta-i reuse/update
  const autoSttNumber = `AUTO-${dateKey}-${pointId.slice(0, 8)}-${section}`;
  const existing =
    (await prisma.finalSubmit.findUnique({ where: { sttNumber } })) ||
    (!payload.sttNumber
      ? await prisma.finalSubmit.findUnique({
          where: { sttNumber: autoSttNumber },
        })
      : null);

  if (existing) {
    if (existing.status === FinalSubmitStatus.COMPLETED) {
      throw new AppError(
        status.BAD_REQUEST,
        "Ei date+point er final submit already approved/completed",
      );
    }
    const updated = await prisma.finalSubmit.update({
      where: { id: existing.id },
      data: {
        date: businessDate.businessDate,
        point: point.name,
        value,
        status: FinalSubmitStatus.PENDING,
        sectionId: section,
      },
      include: includePoint,
    });
    return { ...updated, ...totals };
  }

  const created = await prisma.finalSubmit.create({
    data: {
      date: payload.date ? new Date(payload.date) : businessDate.businessDate,
      point: payload.point || point.name,
      sttNumber,
      value,
      status: FinalSubmitStatus.PENDING,
      businessDateId: businessDate.id,
      sectionId: section,
      distributionPointId: pointId,
    },
    include: includePoint,
  });
  return { ...created, ...totals };
};

// Approve/reject — BM nijer house er point, SUPER_ADMIN/ADMIN sob
const assertApprover = async (user: ScopeUser, pointId: string) => {
  if (
    user.role !== Role.BUSINESS_MANAGER &&
    user.role !== Role.SUPER_ADMIN &&
    user.role !== Role.ADMIN
  ) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! Only BM / Super Admin / Admin can approve final submit.",
    );
  }
  await assertPointAccess(user, pointId);
};

const approveFinalSubmit = async (user: ScopeUser, id: string) => {
  const row = await prisma.finalSubmit.findUnique({ where: { id } });
  if (!row) throw new AppError(status.NOT_FOUND, "Final submit not found");
  await assertApprover(user, row.distributionPointId);
  const updated = await prisma.finalSubmit.update({
    where: { id },
    data: { status: FinalSubmitStatus.COMPLETED },
    include: includePoint,
  });
  const [enriched] = await enrich([updated]);
  return enriched;
};

const rejectFinalSubmit = async (user: ScopeUser, id: string) => {
  const row = await prisma.finalSubmit.findUnique({ where: { id } });
  if (!row) throw new AppError(status.NOT_FOUND, "Final submit not found");
  await assertApprover(user, row.distributionPointId);
  // Schema te REJECTED enum nai — reject mane abar PENDING e ferot
  const updated = await prisma.finalSubmit.update({
    where: { id },
    data: { status: FinalSubmitStatus.PENDING },
    include: includePoint,
  });
  const [enriched] = await enrich([updated]);
  return { ...enriched, rejected: true };
};

// Generic status update (complete soho) — approve rule-i follow kore
const updateFinalSubmitStatus = async (
  user: ScopeUser,
  id: string,
  payload: any,
) => {
  const nextStatus = payload.status;
  if (
    nextStatus !== FinalSubmitStatus.PENDING &&
    nextStatus !== FinalSubmitStatus.COMPLETED
  ) {
    throw new AppError(
      status.BAD_REQUEST,
      "status must be PENDING or COMPLETED",
    );
  }
  if (nextStatus === FinalSubmitStatus.COMPLETED) {
    return approveFinalSubmit(user, id);
  }
  return rejectFinalSubmit(user, id);
};

export const finalSubmitService = {
  getFinalSubmits,
  getFinalSubmitById,
  createFinalSubmit,
  approveFinalSubmit,
  rejectFinalSubmit,
  updateFinalSubmitStatus,
};
