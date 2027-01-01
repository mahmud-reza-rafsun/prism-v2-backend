/* eslint-disable @typescript-eslint/no-explicit-any */
import { Role, UserStatus } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import { ALL_ROLES, ScopeUser } from "../../shared/utils/scope";

// User management — list/get admin, role/status/scope update SUPER_ADMIN/ADMIN.
// Point/DMR user list role diye filter kora jay.

const userInclude = {
  region: { select: { id: true, name: true } },
  area: { select: { id: true, name: true } },
  distributionHouse: { select: { id: true, name: true } },
  territory: { select: { id: true, name: true } },
  distributionPoint: { select: { id: true, name: true, code: true } },
};

const buildWhere = (query: any) => {
  const where: any = { isDeleted: false };
  if (query.role) {
    if (!ALL_ROLES.includes(query.role)) {
      throw new AppError(status.BAD_REQUEST, `Invalid role: ${query.role}`);
    }
    where.role = query.role;
  }
  if (query.status) where.status = query.status;
  if (query.regionId) where.regionId = query.regionId;
  if (query.areaId) where.areaId = query.areaId;
  if (query.distributionHouseId || query.houseId)
    where.distributionHouseId = query.distributionHouseId || query.houseId;
  if (query.territoryId) where.territoryId = query.territoryId;
  if (query.distributionPointId || query.pointId)
    where.distributionPointId = query.distributionPointId || query.pointId;
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ];
  }
  return where;
};

const getUsers = async (_user: ScopeUser, query: any) => {
  const where = buildWhere(query);
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: userInclude,
    }),
    prisma.user.count({ where }),
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const getUserById = async (id: string) => {
  const user = await prisma.user.findUnique({
    where: { id },
    include: userInclude,
  });
  if (!user || user.isDeleted) {
    throw new AppError(status.NOT_FOUND, "User not found");
  }
  return user;
};

// Point/DMR onujayi user list, role filter soho
const getUsersByPoint = async (pointId: string, query: any) => {
  const point = await prisma.distributionPoints.findUnique({
    where: { id: pointId },
  });
  if (!point) throw new AppError(status.NOT_FOUND, "Distribution point not found");
  return getUsers({} as ScopeUser, { ...query, distributionPointId: pointId });
};

const getUsersByRole = async (role: string, query: any) => {
  return getUsers({} as ScopeUser, { ...query, role });
};

const updateUser = async (actor: ScopeUser, id: string, payload: any) => {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.ADMIN) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! Only Super Admin / Admin can update user role/status/scope.",
    );
  }
  const existing = await getUserById(id);
  const data: any = {};

  if (payload.role !== undefined) {
    if (!ALL_ROLES.includes(payload.role)) {
      throw new AppError(status.BAD_REQUEST, `Invalid role: ${payload.role}`);
    }
    if (actor.id === id && payload.role !== existing.role) {
      throw new AppError(
        status.BAD_REQUEST,
        "Nijer role nije change kora jabe na",
      );
    }
    data.role = payload.role;
  }
  if (payload.status !== undefined) {
    if (
      payload.status !== UserStatus.ACTIVE &&
      payload.status !== UserStatus.BLOCKED &&
      payload.status !== UserStatus.DELETED
    ) {
      throw new AppError(
        status.BAD_REQUEST,
        "status must be ACTIVE, BLOCKED or DELETED",
      );
    }
    if (actor.id === id && payload.status !== UserStatus.ACTIVE) {
      throw new AppError(
        status.BAD_REQUEST,
        "Nijeke nije block/delete kora jabe na",
      );
    }
    data.status = payload.status;
    if (payload.status === UserStatus.DELETED) {
      data.isDeleted = true;
      data.deletedAt = new Date();
    }
  }
  if (payload.name !== undefined) data.name = String(payload.name);

  // Scope field — dile exist kore kina check, null dile clear
  const scopeChecks: [string, string][] = [
    ["regionId", "region"],
    ["areaId", "area"],
    ["distributionHouseId", "distributionHouse"],
    ["territoryId", "territory"],
    ["distributionPointId", "distributionPoints"],
  ];
  for (const [field, model] of scopeChecks) {
    if (payload[field] !== undefined) {
      if (payload[field] === null || payload[field] === "") {
        data[field] = null;
      } else {
        const found = await (prisma as any)[model].findUnique({
          where: { id: payload[field] },
        });
        if (!found) {
          throw new AppError(status.BAD_REQUEST, `Invalid ${field}`);
        }
        data[field] = payload[field];
      }
    }
  }

  return prisma.user.update({
    where: { id },
    data,
    include: userInclude,
  });
};

export const userService = {
  getUsers,
  getUserById,
  getUsersByPoint,
  getUsersByRole,
  updateUser,
};
