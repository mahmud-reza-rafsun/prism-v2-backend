/* eslint-disable @typescript-eslint/no-explicit-any */
import { IGTStatus } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import {
  assertHouseAccess,
  assertPointAccess,
  getAllowedHouseIds,
  getAllowedPointIds,
  resolvePointId,
  ScopeUser,
  toFloat,
  toInt,
} from "../../shared/utils/scope";
import { writeAuditLog } from "../../shared/utils/audit-log";

// Stock Management — New Shipment existing module e ache, ekhane
// StockManagement entry/report, Add New IGT (accept/reject),
// Own Point Distribution + Point to Point Distribution, Point Opening Entry.

// ---------- StockManagement ----------
// Schema te StockManagement e point/house field nai — sku + businessDate onujayi.
// Closing = opening + shipment + igt - stt (explicit closing dile setai).
const getStockManagement = async (_user: ScopeUser, query: any) => {
  const where: any = {};
  if (query.businessDateId) where.businessDateId = query.businessDateId;
  if (query.stockManagementSkuId)
    where.stockManagementSkuId = query.stockManagementSkuId;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total, aggregate] = await Promise.all([
    prisma.stockManagement.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        stockManagementSku: { select: { id: true, name: true, code: true } },
        businessDate: { select: { id: true, businessDate: true } },
      },
    }),
    prisma.stockManagement.count({ where }),
    prisma.stockManagement.aggregate({
      where,
      _sum: { skuOpening: true, shipment: true, igt: true, stt: true, closing: true },
    }),
  ]);
  return {
    data,
    totals: aggregate._sum,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const upsertStockEntry = async (_user: ScopeUser, payload: any) => {
  const entries: any[] = Array.isArray(payload.entries)
    ? payload.entries
    : [payload];
  const results: any[] = [];
  for (const entry of entries) {
    const businessDateId = entry.businessDateId || payload.businessDateId;
    const stockManagementSkuId =
      entry.stockManagementSkuId || entry.skuId || payload.stockManagementSkuId;
    if (!businessDateId || !stockManagementSkuId) {
      throw new AppError(
        status.BAD_REQUEST,
        "businessDateId and stockManagementSkuId are required",
      );
    }
    const [businessDate, sku] = await Promise.all([
      prisma.businessDate.findUnique({ where: { id: businessDateId } }),
      prisma.stockManagementSku.findUnique({
        where: { id: stockManagementSkuId },
      }),
    ]);
    if (!businessDate)
      throw new AppError(status.NOT_FOUND, "Business date not found");
    if (!sku)
      throw new AppError(status.BAD_REQUEST, "Invalid stockManagementSkuId");

    const existing = await prisma.stockManagement.findFirst({
      where: { businessDateId, stockManagementSkuId },
    });
    const skuOpening = toInt(entry.skuOpening ?? entry.opening ?? existing?.skuOpening);
    const shipment = toInt(entry.shipment ?? existing?.shipment);
    const igt = toInt(entry.igt ?? existing?.igt);
    const stt = toInt(entry.stt ?? existing?.stt);
    const closing =
      entry.closing !== undefined
        ? toInt(entry.closing)
        : skuOpening + shipment + igt - stt;
    const data = { skuOpening, shipment, igt, stt, closing };
    results.push(
      existing
        ? await prisma.stockManagement.update({
            where: { id: existing.id },
            data,
            include: {
              stockManagementSku: { select: { id: true, name: true, code: true } },
            },
          })
        : await prisma.stockManagement.create({
            data: { ...data, businessDateId, stockManagementSkuId },
            include: {
              stockManagementSku: { select: { id: true, name: true, code: true } },
            },
          }),
    );
  }
  return results;
};

// Stock Management Report — date onujayi stock + own point stock summary
const getStockReport = async (user: ScopeUser, query: any) => {
  const stock = await getStockManagement(user, { ...query, limit: 100 });
  const allowedPointIds = await getAllowedPointIds(user);
  const ownWhere: any = {};
  if (allowedPointIds !== null)
    ownWhere.distributionPointId = { in: allowedPointIds };
  const ownAggregate = await prisma.ownPointDistribution.aggregate({
    where: ownWhere,
    _sum: { pointOnHandStock: true, transferableAmount: true },
    _count: { id: true },
  });
  return {
    stockManagement: stock.data,
    totals: stock.totals,
    transfers: (await getTransferReport(user, query)).data,
    ownPoint: {
      rows: ownAggregate._count.id,
      pointOnHandStock: ownAggregate._sum.pointOnHandStock || 0,
      transferableAmount: ownAggregate._sum.transferableAmount || 0,
    },
  };
};

// ---------- Add New IGT ----------
const getIgtList = async (user: ScopeUser, query: any) => {
  const where: any = {};
  const houseId = query.distributionHouseId || query.houseId;
  if (houseId) {
    await assertHouseAccess(user, houseId);
    where.distributionHouseId = houseId;
  } else {
    const allowed = await getAllowedHouseIds(user);
    if (allowed !== null) where.distributionHouseId = { in: allowed };
  }
  if (query.status) where.PendingTransfer = query.status;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.addNewIgt.findMany({
      where,
      skip,
      take,
      orderBy: { id: "desc" },
      include: {
        distributionHouse: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.addNewIgt.count({ where }),
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const createIgt = async (user: ScopeUser, payload: any) => {
  const houseId =
    payload.distributionHouseId || payload.houseId || user.distributionHouseId;
  if (!houseId) {
    throw new AppError(status.BAD_REQUEST, "distributionHouseId is required");
  }
  await assertHouseAccess(user, houseId);
  const availableAmount = toFloat(
    payload.AvailableAmount ?? payload.availableAmount ?? payload.amount,
  );
  return prisma.addNewIgt.create({
    data: {
      distributionHouseId: houseId,
      AvailableAmount: availableAmount,
      PendingTransfer:
        payload.PendingTransfer === IGTStatus.PENDING ||
        payload.status === IGTStatus.PENDING
          ? IGTStatus.PENDING
          : IGTStatus.NO_PENDING,
    },
    include: {
      distributionHouse: { select: { id: true, name: true, code: true } },
    },
  });
};

const getIgtOrThrow = async (user: ScopeUser, id: string) => {
  const igt = await prisma.addNewIgt.findUnique({ where: { id } });
  if (!igt) throw new AppError(status.NOT_FOUND, "IGT record not found");
  await assertHouseAccess(user, igt.distributionHouseId);
  return igt;
};

// IGT status / accept / reject — schema te REJECTED enum nai,
// accept/reject dutotei PendingTransfer NO_PENDING hoy, action response e thake.
const updateIgtStatus = async (
  user: ScopeUser,
  id: string,
  payload: any,
  action?: "accept" | "reject",
) => {
  await getIgtOrThrow(user, id);
  const rawStatus = payload?.status || payload?.PendingTransfer;
  const nextStatus =
    action || rawStatus === IGTStatus.NO_PENDING
      ? IGTStatus.NO_PENDING
      : rawStatus === IGTStatus.PENDING
        ? IGTStatus.PENDING
        : null;
  if (!nextStatus) {
    throw new AppError(
      status.BAD_REQUEST,
      "status must be PENDING or NO_PENDING",
    );
  }
  const data: any = { PendingTransfer: nextStatus };
  if (payload?.AvailableAmount !== undefined || payload?.availableAmount !== undefined) {
    data.AvailableAmount = toFloat(
      payload.AvailableAmount ?? payload.availableAmount,
    );
  }
  const updated = await prisma.addNewIgt.update({
    where: { id },
    data,
    include: {
      distributionHouse: { select: { id: true, name: true, code: true } },
    },
  });
  return { ...updated, action: action || null };
};

// ---------- Own Point Distribution ----------
const getOwnPointDistribution = async (user: ScopeUser, query: any) => {
  const where: any = {};
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) where.distributionPointId = { in: allowed };
  }
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total, aggregate] = await Promise.all([
    prisma.ownPointDistribution.findMany({
      where,
      skip,
      take,
      orderBy: { updatedAt: "desc" },
      include: {
        distributionPoints: { select: { id: true, name: true, code: true } },
        sttSku: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.ownPointDistribution.count({ where }),
    prisma.ownPointDistribution.aggregate({
      where,
      _sum: { pointOnHandStock: true, transferableAmount: true },
    }),
  ]);
  return {
    data,
    totals: aggregate._sum,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const upsertOwnPoint = async (
  pointId: string,
  sttSkuId: string,
  pointOnHandStock: number,
  transferableAmount: number,
) => {
  const existing = await prisma.ownPointDistribution.findFirst({
    where: { distributionPointId: pointId, sttSkuId },
  });
  if (existing) {
    return prisma.ownPointDistribution.update({
      where: { id: existing.id },
      data: { pointOnHandStock, transferableAmount },
      include: {
        distributionPoints: { select: { id: true, name: true } },
        sttSku: { select: { id: true, name: true, code: true } },
      },
    });
  }
  return prisma.ownPointDistribution.create({
    data: {
      distributionPointId: pointId,
      sttSkuId,
      pointOnHandStock,
      transferableAmount,
    },
    include: {
      distributionPoints: { select: { id: true, name: true } },
      sttSku: { select: { id: true, name: true, code: true } },
    },
  });
};

// Own point distribution entry / Point Opening Entry
const createOwnPointEntry = async (user: ScopeUser, payload: any) => {
  const pointId = resolvePointId(
    user,
    payload.distributionPointId || payload.pointId,
  );
  await assertPointAccess(user, pointId);
  const entries: any[] = Array.isArray(payload.entries)
    ? payload.entries
    : [payload];
  const results: any[] = [];
  for (const entry of entries) {
    const sttSkuId = entry.sttSkuId || entry.skuId;
    if (!sttSkuId) throw new AppError(status.BAD_REQUEST, "sttSkuId is required");
    const sku = await prisma.sttSku.findUnique({ where: { id: sttSkuId } });
    if (!sku) throw new AppError(status.BAD_REQUEST, `Invalid sttSkuId: ${sttSkuId}`);
    results.push(
      await upsertOwnPoint(
        pointId,
        sttSkuId,
        toFloat(entry.pointOnHandStock ?? entry.onHandStock ?? entry.opening),
        toInt(entry.transferableAmount ?? entry.transferAmount),
      ),
    );
  }
  return results;
};

// Point to Point Distribution — ek point theke arek point e transfer
const transferOwnPoint = async (user: ScopeUser, payload: any) => {
  const fromPointId =
    payload.fromPointId || payload.fromDistributionPointId || user.distributionPointId;
  const toPointId = payload.toPointId || payload.toDistributionPointId;
  const sttSkuId = payload.sttSkuId || payload.skuId;
  const amount = toFloat(payload.amount ?? payload.transferAmount ?? payload.quantity);
  if (!fromPointId || !toPointId || !sttSkuId || amount <= 0) {
    throw new AppError(
      status.BAD_REQUEST,
      "fromPointId, toPointId, sttSkuId and positive amount are required",
    );
  }
  if (fromPointId === toPointId) {
    throw new AppError(status.BAD_REQUEST, "From and to point cannot be same");
  }
  await assertPointAccess(user, fromPointId);
  const toPoint = await prisma.distributionPoints.findUnique({
    where: { id: toPointId },
  });
  if (!toPoint) throw new AppError(status.NOT_FOUND, "To point not found");

  const fromRow = await prisma.ownPointDistribution.findFirst({
    where: { distributionPointId: fromPointId, sttSkuId },
  });
  if (!fromRow || fromRow.pointOnHandStock < amount) {
    throw new AppError(
      status.BAD_REQUEST,
      "Insufficient on-hand stock at from point",
    );
  }
  const toRow = await prisma.ownPointDistribution.findFirst({
    where: { distributionPointId: toPointId, sttSkuId },
  });
  const fromPoint = await prisma.distributionPoints.findUnique({
    where: { id: fromPointId },
    select: { id: true, name: true, code: true },
  });
  const sku = await prisma.sttSku.findUnique({
    where: { id: sttSkuId },
    select: { id: true, name: true, code: true },
  });
  const [updatedFrom, updatedTo] = await prisma.$transaction([
    prisma.ownPointDistribution.update({
      where: { id: fromRow.id },
      data: {
        pointOnHandStock: fromRow.pointOnHandStock - amount,
        transferableAmount: Math.max(
          0,
          fromRow.transferableAmount - Math.round(amount),
        ),
      },
    }),
    toRow
      ? prisma.ownPointDistribution.update({
          where: { id: toRow.id },
          data: { pointOnHandStock: toRow.pointOnHandStock + amount },
        })
      : prisma.ownPointDistribution.create({
          data: {
            distributionPointId: toPointId,
            sttSkuId,
            pointOnHandStock: amount,
            transferableAmount: 0,
          },
        }),
  ]);
  // Transfer history log — report e Transfer Point + Receiver Point naam
  const transferLog = await prisma.stockTransferLog.create({
    data: {
      fromPointId,
      fromPointName: fromPoint?.name || "",
      toPointId,
      toPointName: toPoint.name,
      sttSkuId,
      sttSkuName: sku?.name || null,
      amount,
      transferredById: user.id,
    },
  });
  await writeAuditLog(user, {
    action: "STOCK_TRANSFER",
    module: "STOCK",
    entity: "StockTransferLog",
    entityId: transferLog.id,
    pointId: fromPointId,
    details: {
      transferPoint: fromPoint?.name,
      receiverPoint: toPoint.name,
      sku: sku?.name,
      amount,
    },
  });
  return {
    from: updatedFrom,
    to: updatedTo,
    amount,
    transferPoint: fromPoint,
    receiverPoint: { id: toPoint.id, name: toPoint.name, code: toPoint.code },
    sku,
    transferLog,
  };
};

// Stock Transfer Report — Transfer Point (sender) + Receiver Point naam soho
const getTransferReport = async (user: ScopeUser, query: any) => {
  const where: any = {};
  const pointId = query.pointId || query.distributionPointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.OR = [{ fromPointId: pointId }, { toPointId: pointId }];
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) {
      where.OR = [
        { fromPointId: { in: allowed } },
        { toPointId: { in: allowed } },
      ];
    }
  }
  if (query.fromPointId) where.fromPointId = query.fromPointId;
  if (query.toPointId) where.toPointId = query.toPointId;
  if (query.sttSkuId) where.sttSkuId = query.sttSkuId;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(query.from);
    if (query.to)
      where.createdAt.lt = new Date(
        new Date(query.to).getTime() + 24 * 60 * 60 * 1000,
      );
  }
  if (query.search) {
    const search = String(query.search);
    where.AND = [
      ...(where.OR ? [{ OR: where.OR }] : []),
      {
        OR: [
          { fromPointName: { contains: search, mode: "insensitive" } },
          { toPointName: { contains: search, mode: "insensitive" } },
          { sttSkuName: { contains: search, mode: "insensitive" } },
        ],
      },
    ];
    delete where.OR;
  }
  const { page, limit, skip, take } = getPagination(query);
  const [rows, total, aggregate] = await Promise.all([
    prisma.stockTransferLog.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
    }),
    prisma.stockTransferLog.count({ where }),
    prisma.stockTransferLog.aggregate({ where, _sum: { amount: true } }),
  ]);
  const data = rows.map((r: any) => ({
    ...r,
    transferPoint: r.fromPointName,
    receiverPoint: r.toPointName,
    date: r.createdAt,
  }));
  return {
    data,
    totals: { totalAmount: aggregate._sum.amount || 0, transfers: total },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const stockService = {
  getStockManagement,
  upsertStockEntry,
  getStockReport,
  getIgtList,
  createIgt,
  updateIgtStatus,
  getOwnPointDistribution,
  createOwnPointEntry,
  transferOwnPoint,
  getTransferReport,
};
