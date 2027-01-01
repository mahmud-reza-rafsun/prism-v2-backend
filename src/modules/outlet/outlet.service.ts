/* eslint-disable @typescript-eslint/no-explicit-any */
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAuditLog } from "../../shared/utils/audit-log";
import { getPagination } from "../../shared/utils/pagination";
import {
  assertPointAccess,
  getAllowedPointIds,
  ScopeUser,
} from "../../shared/utils/scope";
import { outletEditPermissionService } from "./outlet-edit-permission.service";

// Outlet / Retailer Management — hierarchy Region>Area>House>Territory>Point>Section>Outlet
// Scope: point relation diye filter, global role sob dekhbe.

const OUTLET_FIELDS = [
  "prismID",
  "partnerCode",
  "region",
  "area",
  "territory",
  "house",
  "point",
  "clusterName",
  "clusterType",
  "geoClass",
  "routeNumber",
  "section",
  "retailerName",
  "ownerName",
  "contactNumber",
  "channel",
  "subChannel",
  "superTPG",
  "tpg",
  "pmmInformation",
  "dccScope",
  "address",
  "status",
  "distributionPointsId",
  "sttSkuId",
] as const;

const REQUIRED_FIELDS = [
  "prismID",
  "region",
  "area",
  "territory",
  "house",
  "point",
  "clusterName",
  "clusterType",
  "geoClass",
  "routeNumber",
  "section",
  "retailerName",
  "ownerName",
  "contactNumber",
  "channel",
  "subChannel",
  "superTPG",
  "tpg",
  "sttSkuId",
] as const;

const buildWhere = async (user: ScopeUser, query: any) => {
  const where: any = {};
  const allowedPointIds = await getAllowedPointIds(user);
  const pointId =
    query.distributionPointId || query.distributionPointsId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointsId = pointId;
  } else if (allowedPointIds !== null) {
    where.distributionPointsId = { in: allowedPointIds };
  }
  if (query.routeNumber || query.route)
    where.routeNumber = String(query.routeNumber || query.route);
  if (query.section) where.section = String(query.section);
  if (query.channel) where.channel = String(query.channel);
  if (query.subChannel) where.subChannel = String(query.subChannel);
  if (query.region) where.region = String(query.region);
  if (query.area) where.area = String(query.area);
  if (query.territory) where.territory = String(query.territory);
  if (query.house) where.house = String(query.house);
  if (query.point) where.point = String(query.point);
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { retailerName: { contains: search, mode: "insensitive" } },
      { ownerName: { contains: search, mode: "insensitive" } },
      { prismID: { contains: search, mode: "insensitive" } },
      { partnerCode: { contains: search, mode: "insensitive" } },
      { contactNumber: { contains: search, mode: "insensitive" } },
    ];
  }
  return where;
};

const getOutlets = async (user: ScopeUser, query: any) => {
  const where = await buildWhere(user, query);
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.outlet.findMany({
      where,
      skip,
      take,
      orderBy: [{ routeNumber: "asc" }, { retailerName: "asc" }],
      include: {
        distributionPoints: {
          select: { id: true, name: true, code: true, territoryId: true, distributionHouseId: true },
        },
      },
    }),
    prisma.outlet.count({ where }),
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

// Retailer download — CSV export (filter same as list)
const exportOutletsCsv = async (user: ScopeUser, query: any) => {
  const where = await buildWhere(user, query);
  const outlets = await prisma.outlet.findMany({
    where,
    orderBy: [{ routeNumber: "asc" }, { retailerName: "asc" }],
  });
  const headers = [...OUTLET_FIELDS];
  const escape = (v: unknown) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.join(","),
    ...outlets.map((o: any) => headers.map((h) => escape(o[h])).join(",")),
  ];
  return lines.join("\n");
};

const getOutletById = async (user: ScopeUser, id: string) => {
  const outlet = await prisma.outlet.findUnique({
    where: { id },
    include: {
      distributionPoints: {
        select: { id: true, name: true, code: true, territoryId: true, distributionHouseId: true },
      },
    },
  });
  if (!outlet) throw new AppError(status.NOT_FOUND, "Outlet not found");
  const allowedPointIds = await getAllowedPointIds(user);
  if (
    allowedPointIds !== null &&
    (!outlet.distributionPointsId ||
      !allowedPointIds.includes(outlet.distributionPointsId))
  ) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! This outlet is outside your scope.",
    );
  }
  return outlet;
};

// Edit form-er sohoj naam -> model field
const FIELD_ALIASES: Record<string, string> = {
  name: "retailerName",
  route: "routeNumber",
  cluster: "clusterName",
  owner: "ownerName",
  mobile: "contactNumber",
  phone: "contactNumber",
};

// Optional field — null/"" dile clear kora jabe
const NULLABLE_FIELDS = [
  "partnerCode",
  "pmmInformation",
  "dccScope",
  "address",
] as const;

const pickFields = (payload: any) => {
  const data: any = {};
  for (const [alias, field] of Object.entries(FIELD_ALIASES)) {
    if (payload[field] === undefined && payload[alias] !== undefined) {
      payload = { ...payload, [field]: payload[alias] };
    }
  }
  for (const field of OUTLET_FIELDS) {
    if (payload[field] === undefined) continue;
    if (payload[field] === null || payload[field] === "") {
      if ((NULLABLE_FIELDS as readonly string[]).includes(field)) {
        data[field] = null;
      } else if (payload[field] === "") {
        throw new AppError(status.BAD_REQUEST, `${field} khali rakha jabe na`);
      }
      continue;
    }
    data[field] = String(payload[field]).trim();
  }
  if (data.status && data.status !== "ACTIVE" && data.status !== "INACTIVE") {
    throw new AppError(status.BAD_REQUEST, "status must be ACTIVE or INACTIVE");
  }
  // pointId alias support
  if (!data.distributionPointsId && (payload.distributionPointId || payload.pointId)) {
    data.distributionPointsId = String(
      payload.distributionPointId || payload.pointId,
    );
  }
  return data;
};

const createOutlet = async (user: ScopeUser, payload: any) => {
  const data = pickFields(payload);
  // Point-level user point na dile nijer point auto
  if (!data.distributionPointsId && user.distributionPointId) {
    data.distributionPointsId = user.distributionPointId;
  }
  const missing = REQUIRED_FIELDS.filter((f) => !data[f]);
  if (missing.length > 0) {
    throw new AppError(
      status.BAD_REQUEST,
      `Missing required fields: ${missing.join(", ")}`,
    );
  }
  if (data.distributionPointsId) {
    await assertPointAccess(user, data.distributionPointsId);
  }
  const existing = await prisma.outlet.findUnique({
    where: { prismID: data.prismID },
  });
  if (existing) {
    throw new AppError(status.CONFLICT, "Outlet prismID already exists");
  }
  const sku = await prisma.sttSku.findUnique({ where: { id: data.sttSkuId } });
  if (!sku) throw new AppError(status.BAD_REQUEST, "Invalid sttSkuId");
  return prisma.outlet.create({
    data,
    include: {
      distributionPoints: { select: { id: true, name: true, code: true } },
    },
  });
};

// Outlet edit — BM/CX/Super sorasori, onno user shudhu BM-er deowa
// OutletEditPermission thakle. Permission na thakle backend 403.
// Scope-o thakbe: unscoped permission-e nijer scope-er outlet-i edit hobe,
// point-scoped permission-e oi point-er outlet scope-er baire holeo hobe.
const updateOutlet = async (user: ScopeUser, id: string, payload: any) => {
  const before = await prisma.outlet.findUnique({ where: { id } });
  if (!before) throw new AppError(status.NOT_FOUND, "Outlet not found");
  const { via, permission } =
    await outletEditPermissionService.assertCanEditOutlet(
      user,
      before.distributionPointsId,
    );
  const pointScopedGrant =
    via === "permission" &&
    permission?.pointId &&
    permission.pointId === before.distributionPointsId;
  if (!pointScopedGrant) {
    const allowedPointIds = await getAllowedPointIds(user);
    if (
      allowedPointIds !== null &&
      (!before.distributionPointsId ||
        !allowedPointIds.includes(before.distributionPointsId))
    ) {
      throw new AppError(
        status.FORBIDDEN,
        "Forbidden access! This outlet is outside your scope.",
      );
    }
  }
  const data = pickFields(payload);
  if (data.distributionPointsId) {
    await assertPointAccess(user, data.distributionPointsId);
  }
  if (data.prismID) {
    const existing = await prisma.outlet.findUnique({
      where: { prismID: data.prismID },
    });
    if (existing && existing.id !== id) {
      throw new AppError(status.CONFLICT, "Outlet prismID already exists");
    }
  }
  if (data.sttSkuId) {
    const sku = await prisma.sttSku.findUnique({
      where: { id: data.sttSkuId },
    });
    if (!sku) throw new AppError(status.BAD_REQUEST, "Invalid sttSkuId");
  }
  const updated = await prisma.outlet.update({
    where: { id },
    data,
    include: {
      distributionPoints: { select: { id: true, name: true, code: true } },
    },
  });
  // Audit — ke kon outlet edit korlo, ager value -> notun value
  const changes: Record<string, { from: any; to: any }> = {};
  for (const field of Object.keys(data)) {
    const from = (before as any)[field] ?? null;
    const to = (updated as any)[field] ?? null;
    if (from !== to) changes[field] = { from, to };
  }
  if (Object.keys(changes).length > 0) {
    await writeAuditLog(user, {
      action: "OUTLET_UPDATED",
      module: "OUTLET",
      entity: "Outlet",
      entityId: updated.id,
      pointId: updated.distributionPointsId,
      details: {
        prismID: updated.prismID,
        retailerName: updated.retailerName,
        via,
        permissionId: permission?.id || null,
        changes,
      },
    });
  }
  return updated;
};

export const outletService = {
  getOutlets,
  exportOutletsCsv,
  getOutletById,
  createOutlet,
  updateOutlet,
};
