/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { SalesPlanSource } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import {
  assertHouseAccess,
  assertPointAccess,
  getAllowedHouseIds,
  getAllowedPointIds,
  ScopeUser,
  toFloat,
  toInt,
} from "../../shared/utils/scope";
import { getDisabledSkuIds } from "../../shared/utils/sku-control";

// Reports — sob report e role scope filter thakbe.
// ADS = Average Daily Sales (assumption): date range e total STT / din songkhya.

const csvEscape = (value: unknown) =>
  `"${String(value ?? "").replace(/"/g, '""')}"`;
const toCsv = (headers: string[], rows: unknown[][]) =>
  [headers.join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\n");

// Point scope where fragment (distributionPointId field er jonno)
const pointWhere = async (user: ScopeUser, query: any) => {
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    return { distributionPointId: pointId };
  }
  const allowed = await getAllowedPointIds(user);
  return allowed === null ? {} : { distributionPointId: { in: allowed } };
};

const houseWhere = async (user: ScopeUser, query: any) => {
  const houseId = query.distributionHouseId || query.houseId;
  if (houseId) {
    await assertHouseAccess(user, houseId);
    return { distributionHouseId: houseId };
  }
  const allowed = await getAllowedHouseIds(user);
  return allowed === null ? {} : { distributionHouseId: { in: allowed } };
};

// businessDateId / date / from-to theke businessDate filter
const businessDateWhere = async (query: any) => {
  if (query.businessDateId) return { businessDateId: query.businessDateId };
  const single = query.date || query.businessDate;
  if (single) {
    const parsed = new Date(single);
    if (Number.isNaN(parsed.getTime()))
      throw new AppError(status.BAD_REQUEST, "Invalid date");
    const dayStart = new Date(parsed.toISOString().slice(0, 10));
    const found = await prisma.businessDate.findFirst({
      where: {
        businessDate: {
          gte: dayStart,
          lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000),
        },
      },
    });
    return { businessDateId: found ? found.id : "__no_business_date__" };
  }
  if (query.from || query.to) {
    const range: any = {};
    if (query.from) range.gte = new Date(query.from);
    if (query.to) {
      const to = new Date(query.to);
      range.lt = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    }
    const dates = await prisma.businessDate.findMany({
      where: { businessDate: range },
      select: { id: true },
    });
    return { businessDateId: { in: dates.map((d: any) => d.id) } };
  }
  return {};
};

const paginate = async (query: any, fetchPage: (skip: number, take: number) => Promise<[any[], number]>) => {
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await fetchPage(skip, take);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

// ---------- SSS ----------
const getSss = async (user: ScopeUser, query: any) => {
  const where: any = { ...(await businessDateWhere(query)) };
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.routeSection = { distributionPointsId: pointId };
    const disabled = await getDisabledSkuIds(pointId, SalesPlanSource.SSS);
    if (disabled.size) where.sttSkuId = { notIn: [...disabled] };
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      where.routeSection = { distributionPointsId: { in: allowed } };
  }
  const result = await paginate(query, async (skip, take) =>
    Promise.all([
      prisma.salesSummaryStatement.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: {
          businessDate: { select: { id: true, businessDate: true } },
          routeSection: {
            select: {
              id: true,
              routeNumber: true,
              distributionPoints: { select: { id: true, name: true } },
            },
          },
        },
      }),
      prisma.salesSummaryStatement.count({ where }),
    ]),
  );
  const aggregate = await prisma.salesSummaryStatement.aggregate({
    where,
    _sum: {
      noOfOutlets: true,
      noOfMemos: true,
      totalVolume: true,
      totalValue: true,
      netValue: true,
      discountAmount: true,
    },
  });
  return { ...result, totals: aggregate._sum };
};

// ---------- Route wise STT / Memo ----------
const getRouteWise = async (user: ScopeUser, query: any, kind: "stt" | "memo") => {
  const where: any = {
    ...(await businessDateWhere(query)),
    ...(await pointWhere(user, query)),
  };
  const routePointId = query.distributionPointId || query.pointId;
  if (routePointId) {
    const disabled = await getDisabledSkuIds(
      routePointId,
      kind === "stt"
        ? SalesPlanSource.ROUTE_WISE_STT
        : SalesPlanSource.ROUTE_WISE_STT_MEMO,
    );
    if (disabled.size) where.sttSkuId = { notIn: [...disabled] };
  }
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  if (query.route !== undefined) where.route = toInt(query.route);
  const model: any = kind === "stt" ? prisma.routeWiseStt : prisma.routeWiseMemo;
  const result = await paginate(query, async (skip, take) =>
    Promise.all([
      model.findMany({
        where,
        skip,
        take,
        orderBy: [{ route: "asc" }],
        include: {
          sttSku: {
            select: {
              id: true,
              name: true,
              code: true,
              brand: { select: { id: true, name: true } },
            },
          },
          businessDate: { select: { id: true, businessDate: true } },
          distributionPoints: { select: { id: true, name: true } },
        },
      }),
      model.count({ where }),
    ]),
  );
  const aggregate = await model.aggregate({
    where,
    _sum:
      kind === "stt"
        ? { totalStt: true }
        : { target: true, successfulCall: true },
  });
  return { ...result, totals: aggregate._sum };
};

// ---------- By outlet (STT / memo alada view) ----------
const getByOutlet = async (
  user: ScopeUser,
  query: any,
  view: "all" | "stt" | "memo",
) => {
  const where: any = {
    ...(await businessDateWhere(query)),
    ...(await pointWhere(user, query)),
  };
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  if (query.search) {
    where.OR = [
      { retailerName: { contains: String(query.search), mode: "insensitive" } },
      { retailerCode: { contains: String(query.search), mode: "insensitive" } },
    ];
  }
  let rows = await prisma.byOutletStt.findMany({
    where,
    orderBy: { retailerName: "asc" },
    include: {
      sttSku: { select: { id: true, name: true, code: true } },
      businessDate: { select: { id: true, businessDate: true } },
      distributionPoint: { select: { id: true, name: true } },
    },
  });
  // Route filter outlet theke (ByOutletStt te route field nai)
  const outlets = await prisma.outlet.findMany({
    where: { prismID: { in: rows.map((r: any) => r.retailerCode) } },
    select: { prismID: true, routeNumber: true, section: true },
  });
  const outletMap = new Map<string, any>(outlets.map((o: any) => [o.prismID, o]));
  rows = rows.map((r: any) => ({
    ...r,
    route: outletMap.get(r.retailerCode)?.routeNumber || null,
    section: outletMap.get(r.retailerCode)?.section || null,
  }));
  if (query.route !== undefined || query.routeNumber !== undefined) {
    const route = String(query.route ?? query.routeNumber);
    rows = rows.filter((r: any) => String(r.route) === route);
  }
  if (query.section) {
    rows = rows.filter((r: any) => r.section === String(query.section));
  }
  const totals = {
    totalStt: rows.reduce((s: number, r: any) => s + r.stt, 0),
    totalMemo: rows.reduce((s: number, r: any) => s + r.memo, 0),
    outlets: rows.length,
  };
  const { page, limit, skip, take } = getPagination(query);
  const pageRows = rows.slice(skip, skip + take).map((r: any) => {
    if (view === "stt") {
      const { memo, ...rest } = r;
      return rest;
    }
    if (view === "memo") {
      const { stt, total, ...rest } = r;
      return rest;
    }
    return r;
  });
  return {
    data: pageRows,
    totals,
    meta: {
      page,
      limit,
      total: rows.length,
      totalPages: Math.ceil(rows.length / limit) || 1,
    },
  };
};

// ---------- DS RRS ----------
const getDsRrs = async (_user: ScopeUser, query: any) => {
  // DsrrsReport e point/date field nai — sku + createdAt range filter
  const where: any = {};
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(query.from);
    if (query.to)
      where.createdAt.lt = new Date(
        new Date(query.to).getTime() + 24 * 60 * 60 * 1000,
      );
  }
  const result = await paginate(query, async (skip, take) =>
    Promise.all([
      prisma.dsrrsReport.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
      }),
      prisma.dsrrsReport.count({ where }),
    ]),
  );
  const aggregate = await prisma.dsrrsReport.aggregate({
    where,
    _sum: {
      issue: true,
      return: true,
      totalStt: true,
      memo: true,
      amountTaka: true,
    },
  });
  return { ...result, totals: aggregate._sum };
};

const createDsRrs = async (_user: ScopeUser, payload: any) => {
  if (!payload.sttSkuId)
    throw new AppError(status.BAD_REQUEST, "sttSkuId is required");
  const sku = await prisma.sttSku.findUnique({
    where: { id: payload.sttSkuId },
  });
  if (!sku) throw new AppError(status.BAD_REQUEST, "Invalid sttSkuId");
  const intFields = [
    "issue",
    "return",
    "totalStt",
    "memo",
    "platinum",
    "gold",
    "silver",
    "rcc",
    "trc",
    "bcc",
    "gt",
    "manufacturingFault",
    "marketingFault",
  ];
  const data: any = { sttSkuId: payload.sttSkuId };
  for (const field of intFields) data[field] = toInt(payload[field]);
  data.amountTaka = toFloat(payload.amountTaka);
  return prisma.dsrrsReport.create({ data });
};

// ---------- ADS (Average Daily Sales) ----------
const getAdsRows = async (user: ScopeUser, query: any) => {
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if ((query.from && Number.isNaN(from?.getTime())) || (query.to && Number.isNaN(to?.getTime()))) {
    throw new AppError(status.BAD_REQUEST, "Invalid from/to date");
  }
  const days =
    from && to
      ? Math.max(
          1,
          Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)) + 1,
        )
      : toInt(query.days, 30) || 30;
  const where: any = {
    ...(await businessDateWhere(query)),
    ...(await pointWhere(user, query)),
  };
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  if (query.route !== undefined) where.route = toInt(query.route);
  const rows = await prisma.routeWiseStt.findMany({
    where,
    include: {
      sttSku: { select: { id: true, name: true, code: true } },
      distributionPoints: { select: { id: true, name: true } },
    },
  });
  const groups = new Map<string, any>();
  for (const row of rows) {
    const key = `${row.distributionPointId}|${row.route}|${row.sttSkuId}`;
    const group = groups.get(key) || {
      distributionPointId: row.distributionPointId,
      point: row.distributionPoints?.name || row.point,
      route: row.route,
      sttSkuId: row.sttSkuId,
      sku: row.sttSku?.name || "",
      skuCode: row.sttSku?.code || "",
      totalStt: 0,
    };
    group.totalStt += row.totalStt;
    groups.set(key, group);
  }
  const data = [...groups.values()].map((g) => ({
    ...g,
    days,
    ads: Number((g.totalStt / days).toFixed(2)),
  }));
  return { data, days, from: query.from || null, to: query.to || null };
};

const getAdsCsv = async (user: ScopeUser, query: any) => {
  const { data } = await getAdsRows(user, query);
  return toCsv(
    ["Point", "Route", "SKU", "SKU Code", "Total STT", "Days", "ADS"],
    data.map((r: any) => [r.point, r.route, r.sku, r.skuCode, r.totalStt, r.days, r.ads]),
  );
};

// STT report download by date (route wise)
const getSttCsv = async (user: ScopeUser, query: any) => {
  const where: any = {
    ...(await businessDateWhere(query)),
    ...(await pointWhere(user, query)),
  };
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  const rows = await prisma.routeWiseStt.findMany({
    where,
    orderBy: [{ route: "asc" }],
    include: {
      sttSku: { select: { name: true, code: true } },
      businessDate: { select: { businessDate: true } },
      distributionPoints: { select: { name: true } },
    },
  });
  return toCsv(
    ["Date", "Region", "Area", "Territory", "House", "Point", "Route", "SKU", "SKU Code", "Total STT"],
    rows.map((r: any) => [
      r.businessDate?.businessDate?.toISOString?.().slice(0, 10) || "",
      r.region,
      r.area,
      r.territory,
      r.house,
      r.distributionPoints?.name || r.point,
      r.route,
      r.sttSku?.name || "",
      r.sttSku?.code || "",
      r.totalStt,
    ]),
  );
};

// ---------- Portal report types (schema jotota support kore) ----------
const getBrandWiseSales = async (user: ScopeUser, query: any) => {
  const where: any = {
    ...(await businessDateWhere(query)),
    ...(await pointWhere(user, query)),
  };
  const rows = await prisma.routeWiseStt.findMany({
    where,
    include: {
      sttSku: {
        select: {
          name: true,
          brand: { select: { id: true, name: true } },
          family: { select: { id: true, name: true } },
          segment: { select: { id: true, name: true } },
        },
      },
    },
  });
  const groups = new Map<string, any>();
  for (const row of rows) {
    const brand = row.sttSku?.brand;
    const key = brand?.id || "unknown";
    const group = groups.get(key) || {
      brandId: brand?.id || null,
      brand: brand?.name || "Unknown",
      family: row.sttSku?.family?.name || "",
      segment: row.sttSku?.segment?.name || "",
      totalStt: 0,
    };
    group.totalStt += row.totalStt;
    groups.set(key, group);
  }
  const data = [...groups.values()].sort((a, b) => b.totalStt - a.totalStt);
  return { data, totals: { totalStt: data.reduce((s, r) => s + r.totalStt, 0) } };
};

const getRetailerCount = async (user: ScopeUser, query: any) => {
  const where: any = {};
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointsId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) where.distributionPointsId = { in: allowed };
  }
  const outlets = await prisma.outlet.findMany({
    where,
    select: { channel: true, subChannel: true, section: true, routeNumber: true, point: true },
  });
  const groupBy = (field: string) => {
    const map = new Map<string, number>();
    for (const o of outlets) map.set((o as any)[field] || "", (map.get((o as any)[field] || "") || 0) + 1);
    return [...map.entries()].map(([name, count]) => ({ name, count }));
  };
  return {
    totalOutlets: outlets.length,
    byChannel: groupBy("channel"),
    bySubChannel: groupBy("subChannel"),
    bySection: groupBy("section"),
    byRoute: groupBy("routeNumber"),
    byPoint: groupBy("point"),
  };
};

const getStockMovement = async (_user: ScopeUser, query: any) => {
  const where: any = { ...(await businessDateWhere(query)) };
  if (query.stockManagementSkuId) where.stockManagementSkuId = query.stockManagementSkuId;
  const rows = await prisma.stockManagement.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      stockManagementSku: { select: { id: true, name: true, code: true } },
      businessDate: { select: { businessDate: true } },
    },
  });
  return {
    data: rows,
    totals: {
      skuOpening: rows.reduce((s: number, r: any) => s + r.skuOpening, 0),
      shipment: rows.reduce((s: number, r: any) => s + r.shipment, 0),
      igt: rows.reduce((s: number, r: any) => s + r.igt, 0),
      stt: rows.reduce((s: number, r: any) => s + r.stt, 0),
      closing: rows.reduce((s: number, r: any) => s + r.closing, 0),
    },
  };
};

const getClosingStock = async (user: ScopeUser, query: any) => {
  const movement = await getStockMovement(user, query);
  const allowed = await getAllowedPointIds(user);
  const ownWhere: any = {};
  if (allowed !== null) ownWhere.distributionPointId = { in: allowed };
  const ownPoint = await prisma.ownPointDistribution.findMany({
    where: ownWhere,
    include: {
      distributionPoints: { select: { id: true, name: true } },
      sttSku: { select: { id: true, name: true, code: true } },
    },
  });
  return {
    stockManagementClosing: movement.totals.closing,
    stockManagement: movement.data,
    ownPoint,
    ownPointTotal: ownPoint.reduce(
      (s: number, r: any) => s + r.pointOnHandStock,
      0,
    ),
  };
};

const getSalesPlanVsStt = async (user: ScopeUser, query: any) => {
  const pointId = query.distributionPointId || query.pointId;
  const planWhere: any = { status: "ACTIVE" };
  const sttWhere: any = { ...(await businessDateWhere(query)) };
  if (pointId) {
    await assertPointAccess(user, pointId);
    planWhere.pointId = pointId;
    sttWhere.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) {
      planWhere.pointId = { in: allowed };
      sttWhere.distributionPointId = { in: allowed };
    }
  }
  const [plans, routeWise] = await Promise.all([
    prisma.salesPlan.findMany({ where: planWhere }),
    prisma.routeWiseStt.findMany({ where: sttWhere }),
  ]);
  const skuIds = [...new Set([...plans.map((p: any) => p.sttSkuId), ...routeWise.map((r: any) => r.sttSkuId)])];
  const skus = await prisma.sttSku.findMany({
    where: { id: { in: skuIds } },
    select: { id: true, name: true, code: true },
  });
  const skuMap = new Map<string, any>(skus.map((s: any) => [s.id, s]));
  const groups = new Map<string, any>();
  for (const plan of plans) {
    const key = `${plan.pointId}|${plan.sttSkuId}`;
    const group = groups.get(key) || {
      pointId: plan.pointId,
      sttSkuId: plan.sttSkuId,
      sku: skuMap.get(plan.sttSkuId)?.name || "",
      planCount: 0,
      totalStt: 0,
    };
    group.planCount += 1;
    groups.set(key, group);
  }
  for (const row of routeWise) {
    const key = `${row.distributionPointId}|${row.sttSkuId}`;
    const group = groups.get(key) || {
      pointId: row.distributionPointId,
      sttSkuId: row.sttSkuId,
      sku: skuMap.get(row.sttSkuId)?.name || "",
      planCount: 0,
      totalStt: 0,
    };
    group.totalStt += row.totalStt;
    groups.set(key, group);
  }
  return {
    data: [...groups.values()],
    note: "Schema te SalesPlan e plan quantity field nai, tai planCount (active plan songkhya) vs totalStt dekhano hoyeche",
  };
};

const getPriceBook = async (user: ScopeUser, query: any) => {
  const pointId = query.distributionPointId || query.pointId;
  const retailerWhere: any = {};
  if (pointId) {
    await assertPointAccess(user, pointId);
    retailerWhere.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) retailerWhere.distributionPointId = { in: allowed };
  }
  const [retailerPrices, distributorPrices] = await Promise.all([
    prisma.retailerPrice.findMany({
      where: retailerWhere,
      include: {
        distributionPoint: { select: { id: true, name: true } },
        sttSkus: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.distributorPrice.findMany({
      include: { ShipmentSku: { select: { id: true, name: true, code: true } } },
    }),
  ]);
  return { retailerPrices, distributorPrices };
};

const getSalesTrend = async (user: ScopeUser, query: any) => {
  const where: any = {
    ...(await businessDateWhere(query)),
    ...(await pointWhere(user, query)),
  };
  const rows = await prisma.routeWiseStt.findMany({
    where,
    include: { businessDate: { select: { businessDate: true } } },
  });
  const groups = new Map<string, any>();
  for (const row of rows) {
    const dateKey =
      row.businessDate?.businessDate?.toISOString?.().slice(0, 10) || row.businessDateId;
    const group = groups.get(dateKey) || { date: dateKey, totalStt: 0 };
    group.totalStt += row.totalStt;
    groups.set(dateKey, group);
  }
  return { data: [...groups.values()].sort((a, b) => a.date.localeCompare(b.date)) };
};

const getDataEntryStatus = async (user: ScopeUser, query: any) => {
  const dateWhere = await businessDateWhere(query);
  const pointFilter = await pointWhere(user, query);
  const [routeStatuses, finalSubmits] = await Promise.all([
    prisma.routeSubmitStatus.findMany({
      where: { ...dateWhere, ...pointFilter },
      include: { distributionPoint: { select: { id: true, name: true } } },
    }),
    prisma.finalSubmit.findMany({
      where: { ...dateWhere, ...pointFilter },
      include: { distributionPoint: { select: { id: true, name: true } } },
    }),
  ]);
  return {
    routeStatuses,
    finalSubmits,
    summary: {
      routesPending: routeStatuses.filter((r: any) => r.status === "PENDING").length,
      routesSubmitted: routeStatuses.filter((r: any) => r.status === "SUBMITTED").length,
      finalSubmitPending: finalSubmits.filter((r: any) => r.status === "PENDING").length,
      finalSubmitCompleted: finalSubmits.filter((r: any) => r.status === "COMPLETED").length,
    },
  };
};

const getShipmentReport = async (user: ScopeUser, query: any, summaryOnly: boolean) => {
  const where: any = { ...(await houseWhere(user, query)) };
  if (query.from || query.to) {
    where.targetDate = {};
    if (query.from) where.targetDate.gte = new Date(query.from);
    if (query.to) where.targetDate.lt = new Date(new Date(query.to).getTime() + 24 * 60 * 60 * 1000);
  }
  if (query.shipmentSkuId) where.shipmentSkuId = query.shipmentSkuId;
  const rows = await prisma.shipmentOrder.findMany({
    where,
    orderBy: { targetDate: "desc" },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } },
      distributorPrices: { select: { price: true } },
    },
  });
  const enriched = rows.map((r: any) => ({
    ...r,
    value: r.quantity * toFloat(r.distributorPrices?.[0]?.price),
  }));
  const totals = {
    totalQuantity: enriched.reduce((s: number, r: any) => s + r.quantity, 0),
    totalValue: enriched.reduce((s: number, r: any) => s + r.value, 0),
    orders: enriched.length,
  };
  if (summaryOnly) {
    const groups = new Map<string, any>();
    for (const row of enriched) {
      const key = row.shipmentSkuId;
      const group = groups.get(key) || {
        shipmentSkuId: key,
        sku: row.shipmentSku?.name || "",
        totalQuantity: 0,
        totalValue: 0,
      };
      group.totalQuantity += row.quantity;
      group.totalValue += row.value;
      groups.set(key, group);
    }
    return { data: [...groups.values()], totals };
  }
  return { data: enriched, totals };
};

const getIgtReport = async (user: ScopeUser, query: any, summaryOnly: boolean) => {
  const where: any = { ...(await houseWhere(user, query)) };
  if (query.status) where.PendingTransfer = query.status;
  const rows = await prisma.addNewIgt.findMany({
    where,
    include: { distributionHouse: { select: { id: true, name: true } } },
  });
  const totals = {
    totalAvailableAmount: rows.reduce((s: number, r: any) => s + r.AvailableAmount, 0),
    pending: rows.filter((r: any) => r.PendingTransfer === "PENDING").length,
    noPending: rows.filter((r: any) => r.PendingTransfer === "NO_PENDING").length,
  };
  if (summaryOnly) {
    const groups = new Map<string, any>();
    for (const row of rows) {
      const group = groups.get(row.distributionHouseId) || {
        distributionHouseId: row.distributionHouseId,
        house: row.distributionHouse?.name || "",
        totalAvailableAmount: 0,
        pending: 0,
      };
      group.totalAvailableAmount += row.AvailableAmount;
      if (row.PendingTransfer === "PENDING") group.pending += 1;
      groups.set(row.distributionHouseId, group);
    }
    return { data: [...groups.values()], totals };
  }
  return { data: rows, totals };
};

const getSalesStock = async (user: ScopeUser, query: any, summaryOnly: boolean) => {
  const [byOutlet, stock] = await Promise.all([
    getByOutlet(user, { ...query, limit: 100 }, "all"),
    getStockMovement(user, query),
  ]);
  if (summaryOnly) {
    return {
      sales: byOutlet.totals,
      stock: stock.totals,
    };
  }
  return { sales: byOutlet, stock };
};

export const reportsService = {
  getSss,
  getRouteWiseStt: (user: ScopeUser, query: any) => getRouteWise(user, query, "stt"),
  getRouteWiseMemo: (user: ScopeUser, query: any) => getRouteWise(user, query, "memo"),
  getByOutlet: (user: ScopeUser, query: any) => getByOutlet(user, query, "all"),
  getByOutletStt: (user: ScopeUser, query: any) => getByOutlet(user, query, "stt"),
  getByOutletMemo: (user: ScopeUser, query: any) => getByOutlet(user, query, "memo"),
  getDsRrs,
  createDsRrs,
  getAdsRows,
  getAdsCsv,
  getSttCsv,
  getBrandWiseSales,
  getRetailerCount,
  getStockMovement,
  getClosingStock,
  getSalesPlanVsStt,
  getPriceBook,
  getSalesTrend,
  getDataEntryStatus,
  getShipmentDetails: (user: ScopeUser, query: any) => getShipmentReport(user, query, false),
  getShipmentSummary: (user: ScopeUser, query: any) => getShipmentReport(user, query, true),
  getIgtDetails: (user: ScopeUser, query: any) => getIgtReport(user, query, false),
  getIgtSummary: (user: ScopeUser, query: any) => getIgtReport(user, query, true),
  getSalesStockDetails: (user: ScopeUser, query: any) => getSalesStock(user, query, false),
  getSalesStockSummary: (user: ScopeUser, query: any) => getSalesStock(user, query, true),
};
