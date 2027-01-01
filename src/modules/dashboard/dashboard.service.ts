/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from "../../database/prisma";
import {
  assertPointAccess,
  getAllowedHouseIds,
  getAllowedPointIds,
  isGlobalUser,
  ScopeUser,
  toFloat,
} from "../../shared/utils/scope";

// Dashboard summary — filter: region/area/house/territory/point/segment/family/brand
// Widget: STT Value, Closing Stock Value, MTD STT vs Plan, Section Wise Performance.
// Role scope: global sob, baki nijer scope er point/house.

const resolveFilteredPointIds = async (
  user: ScopeUser,
  query: any,
): Promise<string[] | null> => {
  // null = sob point (global, filter nai)
  let filtered: string[] | null = null;
  const pointWhere: any = {};
  if (query.distributionPointId || query.pointId) {
    const pointId = query.distributionPointId || query.pointId;
    await assertPointAccess(user, pointId);
    return [pointId];
  }
  if (query.territoryId) pointWhere.territoryId = query.territoryId;
  if (query.distributionHouseId || query.houseId)
    pointWhere.distributionHouseId = query.distributionHouseId || query.houseId;
  if (query.areaId)
    pointWhere.distributionHouse = { areaId: query.areaId };
  if (query.regionId)
    pointWhere.distributionHouse = { area: { regionId: query.regionId } };
  if (Object.keys(pointWhere).length > 0) {
    const points = await prisma.distributionPoints.findMany({
      where: pointWhere,
      select: { id: true },
    });
    filtered = points.map((p: any) => p.id);
  }
  const allowed = await getAllowedPointIds(user);
  if (allowed === null) return filtered;
  if (filtered === null) return allowed;
  return filtered.filter((id) => allowed.includes(id));
};

const getSummary = async (user: ScopeUser, query: any) => {
  const pointIds = await resolveFilteredPointIds(user, query);
  const pointFilter =
    pointIds === null ? {} : { distributionPointId: { in: pointIds } };
  const outletPointFilter =
    pointIds === null ? {} : { distributionPointsId: { in: pointIds } };

  // Business date — query te dile seta, na dile latest
  let businessDate: any = null;
  if (query.businessDateId) {
    businessDate = await prisma.businessDate.findUnique({
      where: { id: query.businessDateId },
    });
  } else if (query.date) {
    const parsed = new Date(query.date);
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
    businessDate = await prisma.businessDate.findFirst({
      orderBy: { businessDate: "desc" },
    });
  }
  const dateFilter = businessDate
    ? { businessDateId: businessDate.id }
    : { businessDateId: "__none__" };

  // Segment/family/brand filter — SKU id list ber kore
  let skuFilter: any = {};
  if (query.segmentId || query.familyId || query.brandId) {
    const skuWhere: any = {};
    if (query.segmentId) skuWhere.segmentId = query.segmentId;
    if (query.familyId) skuWhere.familyId = query.familyId;
    if (query.brandId) skuWhere.brandId = query.brandId;
    const skus = await prisma.sttSku.findMany({
      where: skuWhere,
      select: { id: true },
    });
    skuFilter = { sttSkuId: { in: skus.map((s: any) => s.id) } };
  }

  const allowedHouseIds = await getAllowedHouseIds(user);
  const houseFilter =
    allowedHouseIds === null
      ? {}
      : { distributionHouseId: { in: allowedHouseIds } };

  const [
    outletCount,
    pointCount,
    todayByOutlet,
    routeWiseStt,
    routeWiseMemo,
    shipmentAggregate,
    newShipmentAggregate,
    stockAggregate,
    ownPointRows,
    salesPlanCount,
  ] = await Promise.all([
    prisma.outlet.count({ where: outletPointFilter }),
    pointIds === null
      ? prisma.distributionPoints.count()
      : Promise.resolve(pointIds.length),
    prisma.byOutletStt.findMany({
      where: { ...dateFilter, ...pointFilter, ...skuFilter },
      include: { sttSku: { include: { retailerPrice: true } } },
    }),
    prisma.routeWiseStt.findMany({
      where: { ...dateFilter, ...pointFilter, ...skuFilter },
    }),
    prisma.routeWiseMemo.findMany({
      where: { ...dateFilter, ...pointFilter, ...skuFilter },
    }),
    prisma.shipmentOrder.aggregate({
      where: houseFilter,
      _sum: { quantity: true },
      _count: { id: true },
    }),
    prisma.newShipment.aggregate({
      where: houseFilter,
      _sum: { onHandStock: true, ShipmentQuantity: true },
    }),
    prisma.stockManagement.aggregate({
      where: businessDate ? { businessDateId: businessDate.id } : {},
      _sum: { closing: true, skuOpening: true, shipment: true, igt: true, stt: true },
    }),
    prisma.ownPointDistribution.findMany({
      where: { ...pointFilter, ...skuFilter },
      include: { sttSku: { include: { retailerPrice: true } } },
    }),
    prisma.salesPlan.count({
      where: {
        status: "ACTIVE",
        ...(pointIds === null ? {} : { pointId: { in: pointIds } }),
        ...skuFilter,
      },
    }),
  ]);

  const todayStt = todayByOutlet.reduce((s: number, r: any) => s + r.stt, 0);
  const todayMemo = todayByOutlet.reduce((s: number, r: any) => s + r.memo, 0);
  const sttValue = todayByOutlet.reduce(
    (s: number, r: any) =>
      s + r.stt * toFloat(r.sttSku?.retailerPrice?.price),
    0,
  );
  const closingStockQty = ownPointRows.reduce(
    (s: number, r: any) => s + r.pointOnHandStock,
    0,
  );
  const closingStockValue = ownPointRows.reduce(
    (s: number, r: any) =>
      s + r.pointOnHandStock * toFloat(r.sttSku?.retailerPrice?.price),
    0,
  );

  // MTD STT vs Plan — business date er month er route wise STT
  let mtdStt = 0;
  if (businessDate) {
    const bd = new Date(businessDate.businessDate);
    const monthStart = new Date(bd.getFullYear(), bd.getMonth(), 1);
    const monthDates = await prisma.businessDate.findMany({
      where: { businessDate: { gte: monthStart, lte: bd } },
      select: { id: true },
    });
    const mtdAggregate = await prisma.routeWiseStt.aggregate({
      where: {
        businessDateId: { in: monthDates.map((d: any) => d.id) },
        ...pointFilter,
        ...skuFilter,
      },
      _sum: { totalStt: true },
    });
    mtdStt = mtdAggregate._sum.totalStt || 0;
  }

  // Section wise performance — outlet section onujayi STT/memo
  const outletsForRows = await prisma.outlet.findMany({
    where: { prismID: { in: todayByOutlet.map((r: any) => r.retailerCode) } },
    select: { prismID: true, section: true, routeNumber: true },
  });
  const outletMap = new Map<string, any>(outletsForRows.map((o: any) => [o.prismID, o]));
  const sectionMap = new Map<string, any>();
  for (const row of todayByOutlet) {
    const section = outletMap.get(row.retailerCode)?.section || "Unknown";
    const group = sectionMap.get(section) || {
      section,
      totalStt: 0,
      totalMemo: 0,
      outlets: 0,
    };
    group.totalStt += row.stt;
    group.totalMemo += row.memo;
    group.outlets += 1;
    sectionMap.set(section, group);
  }

  return {
    businessDate: businessDate
      ? { id: businessDate.id, businessDate: businessDate.businessDate }
      : null,
    scope: isGlobalUser(user) ? "global" : "scoped",
    counts: {
      outlets: outletCount,
      points: pointCount,
      activeSalesPlans: salesPlanCount,
    },
    today: {
      stt: todayStt,
      memo: todayMemo,
      sttValue,
      routeWiseStt: routeWiseStt.reduce(
        (s: number, r: any) => s + r.totalStt,
        0,
      ),
      targetOutlet: routeWiseMemo.reduce(
        (s: number, r: any) => s + r.target,
        0,
      ),
      successfulCall: routeWiseMemo.reduce(
        (s: number, r: any) => s + r.successfulCall,
        0,
      ),
    },
    widgets: {
      sttValue,
      closingStockValue,
      closingStockQty,
      mtdSttVsPlan: {
        mtdStt,
        activePlanCount: salesPlanCount,
        note: "Schema te SalesPlan e plan quantity nai, tai plan count dekhano hoyeche",
      },
      sectionWisePerformance: [...sectionMap.values()],
    },
    shipment: {
      orders: shipmentAggregate._count.id,
      totalQuantity: shipmentAggregate._sum.quantity || 0,
      newShipmentOnHand: newShipmentAggregate._sum.onHandStock || 0,
      newShipmentQuantity: newShipmentAggregate._sum.ShipmentQuantity || 0,
    },
    stock: {
      closing: stockAggregate._sum.closing || 0,
      opening: stockAggregate._sum.skuOpening || 0,
      shipment: stockAggregate._sum.shipment || 0,
      igt: stockAggregate._sum.igt || 0,
      stt: stockAggregate._sum.stt || 0,
      ownPointOnHand: closingStockQty,
    },
  };
};

// Dashboard export — section wise performance CSV
const getSummaryCsv = async (user: ScopeUser, query: any) => {
  const summary = await getSummary(user, query);
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["Section", "Total STT", "Total Memo", "Outlets"].join(","),
    ...summary.widgets.sectionWisePerformance.map((r: any) =>
      [r.section, r.totalStt, r.totalMemo, r.outlets].map(escape).join(","),
    ),
  ];
  return lines.join("\n");
};

export const dashboardService = { getSummary, getSummaryCsv };
