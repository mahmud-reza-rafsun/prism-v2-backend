/* eslint-disable @typescript-eslint/no-explicit-any */
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAuditLog } from "../../shared/utils/audit-log";
import {
  assertPointAccess,
  getAllowedPointIds,
  resolvePointId,
  ScopeUser,
  toFloat,
} from "../../shared/utils/scope";

// QC module:
// 1. Shipment Order QC — order qty vs received qty check list
// 2. Data Entry QC — route/point onujayi sales/stock/memo qty entry
// 3. Sales & Stock QC — system qty vs QC qty variance
// 4. QC Summary — date range e total + variance %
// Entry: BM / CX Admin (ADMIN) / SUPER_ADMIN / COMPUTER_OPERATOR (route e)
// View: sob role, kintu nijer scope er point ei seemaboddho.
// skuId SttSku ba ShipmentSku — dutoi cholbe, name jekhan theke pawa jay.

// Prisma client regenerate na howa porjonto notun model any diye access
const db = prisma as any;

const parseDate = (value: any, fallbackToday = false): Date => {
  if (!value) {
    if (!fallbackToday) throw new AppError(status.BAD_REQUEST, "date is required");
    const today = new Date();
    return new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
    );
  }
  const key = String(value).slice(0, 10);
  const parsed = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== key) {
    throw new AppError(status.BAD_REQUEST, `Invalid date: ${value}`);
  }
  return parsed;
};

const dateKey = (date: Date) => date.toISOString().slice(0, 10);

const varianceOf = (actual: number, expected: number) => {
  const variance = Number((actual - expected).toFixed(2));
  return {
    variance,
    variancePercent:
      expected !== 0 ? Number(((variance / expected) * 100).toFixed(2)) : null,
    status: variance === 0 ? "MATCH" : variance < 0 ? "SHORT" : "EXCESS",
  };
};

// Point filter: pointId dile scope check, na dile allowed point gula
// (global role hole allowed=null mane sob point)
const pointFilter = async (user: ScopeUser, query: any) => {
  const pointId = query.pointId || query.distributionPointId;
  if (pointId) {
    const point = await assertPointAccess(user, pointId);
    return { pointId, point, where: { pointId } as any };
  }
  const allowed = await getAllowedPointIds(user);
  return {
    pointId: null as string | null,
    point: null as any,
    where: (allowed === null ? {} : { pointId: { in: allowed } }) as any,
  };
};

const pointNames = async (pointIds: string[]) => {
  const ids = [...new Set(pointIds.filter(Boolean))];
  if (!ids.length) return new Map<string, any>();
  const points = await prisma.distributionPoints.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, code: true, distributionHouseId: true },
  });
  return new Map(points.map((p: any) => [p.id, p]));
};

// skuId SttSku / ShipmentSku jekono ekta — duto table thekei name ana hoy
const skuNames = async (skuIds: string[]) => {
  const ids = [...new Set(skuIds.filter(Boolean))];
  const map = new Map<string, any>();
  if (!ids.length) return map;
  const [sttSkus, shipmentSkus] = await Promise.all([
    prisma.sttSku.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        code: true,
        packSize: true,
        family: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
      },
    }),
    prisma.shipmentSku.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, code: true, packSize: true },
    }),
  ]);
  for (const sku of shipmentSkus)
    map.set(sku.id, { ...sku, skuType: "SHIPMENT_SKU", family: null, brand: null });
  for (const sku of sttSkus) map.set(sku.id, { ...sku, skuType: "STT_SKU" });
  return map;
};

const assertSkuExists = async (skuId: string) => {
  if (!skuId) throw new AppError(status.BAD_REQUEST, "skuId is required");
  const [sttSku, shipmentSku] = await Promise.all([
    prisma.sttSku.findUnique({ where: { id: skuId }, select: { id: true, name: true } }),
    prisma.shipmentSku.findUnique({
      where: { id: skuId },
      select: { id: true, name: true },
    }),
  ]);
  const sku = sttSku || shipmentSku;
  if (!sku) throw new AppError(status.BAD_REQUEST, `Invalid skuId: ${skuId}`);
  return sku;
};

const assertQty = (value: any, field: string): number => {
  if (value === undefined || value === null || value === "") return 0;
  const qty = toFloat(value, Number.NaN);
  if (!Number.isFinite(qty) || qty < 0) {
    throw new AppError(status.BAD_REQUEST, `${field} must be a number >= 0`);
  }
  return qty;
};

// ---------- 1. Shipment Order QC (order vs received) ----------

const getShipmentOrderChecks = async (user: ScopeUser, query: any) => {
  const date = parseDate(query.date, true);
  const { pointId, point, where } = await pointFilter(user, query);
  const rows = await db.qcShipmentOrder.findMany({
    where: { ...where, date },
    orderBy: [{ pointId: "asc" }, { createdAt: "asc" }],
  });

  // Ek point select kora thakle system ShipmentOrder (house level)
  // theke order qty miliye check list banano hoy — QC entry na thaka
  // SKU gula NOT_CHECKED hishebe ashe.
  const systemOrders =
    pointId && point
      ? await prisma.shipmentOrder.findMany({
          where: {
            distributionHouseId: point.distributionHouseId,
            targetDate: date,
          },
          include: {
            shipmentSku: { select: { id: true, name: true, code: true, packSize: true } },
          },
        })
      : [];
  const systemBySku = new Map(systemOrders.map((o: any) => [o.shipmentSkuId, o]));

  const [points, skus] = await Promise.all([
    pointNames(rows.map((r: any) => r.pointId)),
    skuNames([
      ...rows.map((r: any) => r.skuId),
      ...systemOrders.map((o: any) => o.shipmentSkuId),
    ]),
  ]);

  const data = rows.map((row: any) => {
    const systemOrderQty = systemBySku.get(row.skuId)?.quantity ?? null;
    const orderQty = row.orderQty || systemOrderQty || 0;
    return {
      id: row.id,
      pointId: row.pointId,
      point: points.get(row.pointId)?.name || "",
      date: dateKey(row.date),
      skuId: row.skuId,
      sku: skus.get(row.skuId)?.name || "",
      skuCode: skus.get(row.skuId)?.code || "",
      systemOrderQty,
      orderQty,
      receivedQty: row.receivedQty,
      ...varianceOf(row.receivedQty, orderQty),
      remarks: row.remarks,
      enteredById: row.enteredById,
      updatedAt: row.updatedAt,
    };
  });

  if (pointId) {
    const checkedSkuIds = new Set(rows.map((r: any) => r.skuId));
    for (const order of systemOrders) {
      if (checkedSkuIds.has(order.shipmentSkuId)) continue;
      data.push({
        id: null,
        pointId,
        point: point?.name || "",
        date: dateKey(date),
        skuId: order.shipmentSkuId,
        sku: order.shipmentSku?.name || "",
        skuCode: order.shipmentSku?.code || "",
        systemOrderQty: order.quantity,
        orderQty: order.quantity,
        receivedQty: null,
        variance: null,
        variancePercent: null,
        status: "NOT_CHECKED",
        remarks: null,
        enteredById: null,
        updatedAt: null,
      });
    }
  }

  const checked = data.filter((d: any) => d.receivedQty !== null);
  const totalOrderQty = checked.reduce((s: number, d: any) => s + d.orderQty, 0);
  const totalReceivedQty = checked.reduce(
    (s: number, d: any) => s + (d.receivedQty || 0),
    0,
  );
  return {
    date: dateKey(date),
    pointId,
    data,
    totals: {
      totalSku: data.length,
      checkedSku: checked.length,
      notCheckedSku: data.length - checked.length,
      totalOrderQty,
      totalReceivedQty,
      ...varianceOf(totalReceivedQty, totalOrderQty),
    },
  };
};

const upsertShipmentOrderCheck = async (user: ScopeUser, payload: any) => {
  const entries: any[] = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results: any[] = [];
  for (const entry of entries) {
    const pointId = resolvePointId(
      user,
      entry.pointId || entry.distributionPointId || payload.pointId || payload.distributionPointId,
    );
    await assertPointAccess(user, pointId);
    const date = parseDate(entry.date || payload.date);
    const skuId = entry.skuId || entry.sttSkuId || entry.shipmentSkuId;
    const sku = await assertSkuExists(skuId);
    const orderQty = assertQty(entry.orderQty, "orderQty");
    const receivedQty = assertQty(entry.receivedQty, "receivedQty");
    const before = await db.qcShipmentOrder.findUnique({
      where: { pointId_date_skuId: { pointId, date, skuId } },
    });
    const saved = await db.qcShipmentOrder.upsert({
      where: { pointId_date_skuId: { pointId, date, skuId } },
      create: {
        pointId,
        date,
        skuId,
        orderQty,
        receivedQty,
        remarks: entry.remarks ? String(entry.remarks) : null,
        enteredById: user.id,
      },
      update: {
        orderQty,
        receivedQty,
        remarks: entry.remarks !== undefined ? String(entry.remarks || "") || null : undefined,
        enteredById: user.id,
      },
    });
    await writeAuditLog(user, {
      action: before ? "QC_SHIPMENT_ORDER_UPDATE" : "QC_SHIPMENT_ORDER_CREATE",
      module: "QC",
      entity: "QcShipmentOrder",
      entityId: saved.id,
      pointId,
      details: {
        date: dateKey(date),
        skuId,
        skuName: sku.name,
        before: before
          ? { orderQty: before.orderQty, receivedQty: before.receivedQty }
          : null,
        after: { orderQty, receivedQty },
      },
    });
    results.push({
      ...saved,
      date: dateKey(saved.date),
      sku: sku.name,
      ...varianceOf(receivedQty, orderQty),
    });
  }
  return results.length === 1 ? results[0] : results;
};

// ---------- 2. Data Entry QC ----------

const getDataEntries = async (user: ScopeUser, query: any) => {
  const date = parseDate(query.date, true);
  const { pointId, where } = await pointFilter(user, query);
  const filter: any = { ...where, date };
  if (query.routeId !== undefined) filter.routeId = String(query.routeId);
  if (query.skuId) filter.skuId = query.skuId;
  const rows = await db.qcEntry.findMany({
    where: filter,
    orderBy: [{ pointId: "asc" }, { routeId: "asc" }, { createdAt: "asc" }],
  });
  const [points, skus] = await Promise.all([
    pointNames(rows.map((r: any) => r.pointId)),
    skuNames(rows.map((r: any) => r.skuId)),
  ]);
  const data = rows.map((row: any) => ({
    ...row,
    date: dateKey(row.date),
    point: points.get(row.pointId)?.name || "",
    sku: skus.get(row.skuId)?.name || "",
    skuCode: skus.get(row.skuId)?.code || "",
  }));
  return {
    date: dateKey(date),
    pointId,
    data,
    totals: {
      totalEntries: data.length,
      totalSalesQty: data.reduce((s: number, d: any) => s + d.salesQty, 0),
      totalStockQty: data.reduce((s: number, d: any) => s + d.stockQty, 0),
      totalMemoQty: data.reduce((s: number, d: any) => s + d.memoQty, 0),
    },
  };
};

const upsertDataEntry = async (user: ScopeUser, payload: any) => {
  const entries: any[] = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results: any[] = [];
  for (const entry of entries) {
    const pointId = resolvePointId(
      user,
      entry.pointId || entry.distributionPointId || payload.pointId || payload.distributionPointId,
    );
    await assertPointAccess(user, pointId);
    const date = parseDate(entry.date || payload.date);
    const routeId = String(entry.routeId ?? entry.route ?? payload.routeId ?? "");
    const skuId = entry.skuId || entry.sttSkuId || entry.shipmentSkuId;
    const sku = await assertSkuExists(skuId);
    const salesQty = assertQty(entry.salesQty, "salesQty");
    const stockQty = assertQty(entry.stockQty, "stockQty");
    const memoQty = assertQty(entry.memoQty, "memoQty");
    const before = await db.qcEntry.findUnique({
      where: { pointId_date_routeId_skuId: { pointId, date, routeId, skuId } },
    });
    const saved = await db.qcEntry.upsert({
      where: { pointId_date_routeId_skuId: { pointId, date, routeId, skuId } },
      create: {
        pointId,
        date,
        routeId,
        skuId,
        salesQty,
        stockQty,
        memoQty,
        remarks: entry.remarks ? String(entry.remarks) : null,
        enteredById: user.id,
      },
      update: {
        salesQty,
        stockQty,
        memoQty,
        remarks: entry.remarks !== undefined ? String(entry.remarks || "") || null : undefined,
        enteredById: user.id,
      },
    });
    await writeAuditLog(user, {
      action: before ? "QC_DATA_ENTRY_UPDATE" : "QC_DATA_ENTRY_CREATE",
      module: "QC",
      entity: "QcEntry",
      entityId: saved.id,
      pointId,
      details: {
        date: dateKey(date),
        routeId,
        skuId,
        skuName: sku.name,
        before: before
          ? {
              salesQty: before.salesQty,
              stockQty: before.stockQty,
              memoQty: before.memoQty,
            }
          : null,
        after: { salesQty, stockQty, memoQty },
      },
    });
    results.push({ ...saved, date: dateKey(saved.date), sku: sku.name });
  }
  return results.length === 1 ? results[0] : results;
};

// ---------- 3. Sales & Stock QC (system vs QC) ----------

const getSalesStock = async (user: ScopeUser, query: any) => {
  const date = parseDate(query.date, true);
  const { pointId, where } = await pointFilter(user, query);
  const allowedPointIds: string[] | null = pointId
    ? [pointId]
    : where.pointId?.in || null;

  const businessDate = await prisma.businessDate.findFirst({
    where: {
      businessDate: {
        gte: date,
        lt: new Date(date.getTime() + 24 * 60 * 60 * 1000),
      },
    },
    select: { id: true },
  });

  const [qcRows, systemSales, systemStock] = await Promise.all([
    db.qcEntry.findMany({ where: { ...where, date } }),
    businessDate
      ? prisma.byOutletStt.findMany({
          where: {
            businessDateId: businessDate.id,
            ...(allowedPointIds
              ? { distributionPointId: { in: allowedPointIds } }
              : {}),
          },
          select: { sttSkuId: true, stt: true, memo: true },
        })
      : Promise.resolve([] as any[]),
    prisma.ownPointDistribution.findMany({
      where: allowedPointIds
        ? { distributionPointId: { in: allowedPointIds } }
        : {},
      select: { sttSkuId: true, pointOnHandStock: true },
    }),
  ]);

  const groups = new Map<string, any>();
  const groupOf = (skuId: string) => {
    const group = groups.get(skuId) || {
      skuId,
      systemSalesQty: 0,
      qcSalesQty: 0,
      systemStockQty: 0,
      qcStockQty: 0,
      systemMemoQty: 0,
      qcMemoQty: 0,
    };
    groups.set(skuId, group);
    return group;
  };
  for (const row of qcRows) {
    const group = groupOf(row.skuId);
    group.qcSalesQty += row.salesQty;
    group.qcStockQty += row.stockQty;
    group.qcMemoQty += row.memoQty;
  }
  for (const row of systemSales) {
    const group = groupOf(row.sttSkuId);
    group.systemSalesQty += row.stt;
    group.systemMemoQty += row.memo;
  }
  for (const row of systemStock) {
    groupOf(row.sttSkuId).systemStockQty += row.pointOnHandStock;
  }

  const skus = await skuNames([...groups.keys()]);
  const data = [...groups.values()]
    .map((group) => {
      const sales = varianceOf(group.qcSalesQty, group.systemSalesQty);
      const stock = varianceOf(group.qcStockQty, group.systemStockQty);
      const memo = varianceOf(group.qcMemoQty, group.systemMemoQty);
      return {
        ...group,
        sku: skus.get(group.skuId)?.name || "",
        skuCode: skus.get(group.skuId)?.code || "",
        family: skus.get(group.skuId)?.family?.name || "",
        salesVariance: sales.variance,
        salesVariancePercent: sales.variancePercent,
        stockVariance: stock.variance,
        stockVariancePercent: stock.variancePercent,
        memoVariance: memo.variance,
        memoVariancePercent: memo.variancePercent,
        status:
          sales.variance === 0 && stock.variance === 0 && memo.variance === 0
            ? "MATCH"
            : "VARIANCE",
      };
    })
    .sort((a, b) => a.sku.localeCompare(b.sku));

  const sum = (field: string) => data.reduce((s, d) => s + d[field], 0);
  return {
    date: dateKey(date),
    pointId,
    data,
    totals: {
      totalSku: data.length,
      matchSku: data.filter((d) => d.status === "MATCH").length,
      varianceSku: data.filter((d) => d.status === "VARIANCE").length,
      systemSalesQty: sum("systemSalesQty"),
      qcSalesQty: sum("qcSalesQty"),
      salesVariance: sum("salesVariance"),
      systemStockQty: sum("systemStockQty"),
      qcStockQty: sum("qcStockQty"),
      stockVariance: sum("stockVariance"),
      systemMemoQty: sum("systemMemoQty"),
      qcMemoQty: sum("qcMemoQty"),
      memoVariance: sum("memoVariance"),
    },
    note: "System sales/memo ByOutletStt (business date) theke, system stock OwnPointDistribution on-hand theke neowa",
  };
};

// ---------- 4. QC Summary ----------

const getSummary = async (user: ScopeUser, query: any) => {
  const today = parseDate(null, true);
  const from = query.from
    ? parseDate(query.from)
    : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const to = query.to ? parseDate(query.to) : today;
  if (to < from) throw new AppError(status.BAD_REQUEST, "to date from er age hote parbe na");
  const { pointId, where } = await pointFilter(user, query);
  const dateWhere = { date: { gte: from, lte: to } };

  const [shipmentRows, entryRows] = await Promise.all([
    db.qcShipmentOrder.findMany({ where: { ...where, ...dateWhere } }),
    db.qcEntry.findMany({ where: { ...where, ...dateWhere } }),
  ]);

  const totalOrderQty = shipmentRows.reduce((s: number, r: any) => s + r.orderQty, 0);
  const totalReceivedQty = shipmentRows.reduce(
    (s: number, r: any) => s + r.receivedQty,
    0,
  );
  const shipmentVariance = varianceOf(totalReceivedQty, totalOrderQty);

  const points = await pointNames([
    ...shipmentRows.map((r: any) => r.pointId),
    ...entryRows.map((r: any) => r.pointId),
  ]);
  const byPointMap = new Map<string, any>();
  const pointGroup = (pid: string) => {
    const group = byPointMap.get(pid) || {
      pointId: pid,
      point: points.get(pid)?.name || "",
      orderQty: 0,
      receivedQty: 0,
      salesQty: 0,
      stockQty: 0,
      memoQty: 0,
      shipmentChecks: 0,
      dataEntries: 0,
    };
    byPointMap.set(pid, group);
    return group;
  };
  for (const row of shipmentRows) {
    const group = pointGroup(row.pointId);
    group.orderQty += row.orderQty;
    group.receivedQty += row.receivedQty;
    group.shipmentChecks += 1;
  }
  for (const row of entryRows) {
    const group = pointGroup(row.pointId);
    group.salesQty += row.salesQty;
    group.stockQty += row.stockQty;
    group.memoQty += row.memoQty;
    group.dataEntries += 1;
  }
  const byPoint = [...byPointMap.values()].map((group) => ({
    ...group,
    ...varianceOf(group.receivedQty, group.orderQty),
  }));

  return {
    from: dateKey(from),
    to: dateKey(to),
    pointId,
    totals: {
      shipmentChecks: shipmentRows.length,
      dataEntries: entryRows.length,
      totalOrderQty,
      totalReceivedQty,
      variance: shipmentVariance.variance,
      variancePercent: shipmentVariance.variancePercent,
      totalSalesQty: entryRows.reduce((s: number, r: any) => s + r.salesQty, 0),
      totalStockQty: entryRows.reduce((s: number, r: any) => s + r.stockQty, 0),
      totalMemoQty: entryRows.reduce((s: number, r: any) => s + r.memoQty, 0),
    },
    byPoint,
  };
};

export const qcService = {
  getShipmentOrderChecks,
  upsertShipmentOrderCheck,
  getDataEntries,
  upsertDataEntry,
  getSalesStock,
  getSummary,
};
