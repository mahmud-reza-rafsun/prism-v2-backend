/* eslint-disable @typescript-eslint/no-explicit-any */
import { Role } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../errors/app-error";

// User scope filter helper — role onujayi data seemaboddho rakhar jonno.
// SUPER_ADMIN / ADMIN / HEAD_OF_TRADE sob dekhbe, baki ra nijer
// region/area/house/territory/point scope er moddhe thakbe.

export interface ScopeUser {
  id: string;
  role: Role;
  regionId?: string | null;
  areaId?: string | null;
  distributionHouseId?: string | null;
  territoryId?: string | null;
  distributionPointId?: string | null;
}

export const ALL_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.FINANCE_CONTROLLER,
  Role.ACCOUNTS_OFFICER,
  Role.REGIONAL_MANAGER,
  Role.REGIONAL_REPORTING_OFFICER,
  Role.FG_SUPERVISOR,
  Role.AREA_MANAGER,
  Role.TERRITORY_OFFICER,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
];

export const GLOBAL_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
];

export const isGlobalUser = (user: ScopeUser): boolean =>
  GLOBAL_ROLES.includes(user.role);

// User er sobcheye specific scope diye point filter banano hoy
// (point > territory > house > area > region). Scope na thakle khali list.
const pointScopeWhere = (user: ScopeUser): any | null => {
  if (user.distributionPointId) return { id: user.distributionPointId };
  if (user.territoryId) return { territoryId: user.territoryId };
  if (user.distributionHouseId)
    return { distributionHouseId: user.distributionHouseId };
  if (user.areaId) return { distributionHouse: { areaId: user.areaId } };
  if (user.regionId)
    return { distributionHouse: { area: { regionId: user.regionId } } };
  return null;
};

// null mane global user — kono filter lagbe na
export const getAllowedPointIds = async (
  user: ScopeUser,
): Promise<string[] | null> => {
  if (isGlobalUser(user)) return null;
  const where = pointScopeWhere(user);
  if (!where) return [];
  const points = await prisma.distributionPoints.findMany({
    where,
    select: { id: true },
  });
  return points.map((p: any) => p.id);
};

export const getAllowedHouseIds = async (
  user: ScopeUser,
): Promise<string[] | null> => {
  if (isGlobalUser(user)) return null;
  if (user.distributionHouseId) return [user.distributionHouseId];
  if (user.distributionPointId) {
    const point = await prisma.distributionPoints.findUnique({
      where: { id: user.distributionPointId },
      select: { distributionHouseId: true },
    });
    return point ? [point.distributionHouseId] : [];
  }
  if (user.territoryId) {
    const territory = await prisma.territory.findUnique({
      where: { id: user.territoryId },
      select: { distributionHouseId: true },
    });
    return territory ? [territory.distributionHouseId] : [];
  }
  if (user.areaId) {
    const houses = await prisma.distributionHouse.findMany({
      where: { areaId: user.areaId },
      select: { id: true },
    });
    return houses.map((h: any) => h.id);
  }
  if (user.regionId) {
    const houses = await prisma.distributionHouse.findMany({
      where: { area: { regionId: user.regionId } },
      select: { id: true },
    });
    return houses.map((h: any) => h.id);
  }
  return [];
};

// Point access check — point na thakle 404, scope er baire hole 403.
// Hierarchy name gulo soho point ferot dey (aggregate row te name lage).
export const assertPointAccess = async (user: ScopeUser, pointId: string) => {
  if (!pointId) {
    throw new AppError(status.BAD_REQUEST, "distributionPointId is required");
  }
  const point = await prisma.distributionPoints.findUnique({
    where: { id: pointId },
    include: {
      territory: true,
      distributionHouse: { include: { area: { include: { region: true } } } },
    },
  });
  if (!point) {
    throw new AppError(status.NOT_FOUND, "Distribution point not found");
  }
  if (!isGlobalUser(user)) {
    const allowed = await getAllowedPointIds(user);
    if (!allowed || !allowed.includes(pointId)) {
      throw new AppError(
        status.FORBIDDEN,
        "Forbidden access! This point is outside your scope.",
      );
    }
  }
  return point;
};

export const assertHouseAccess = async (user: ScopeUser, houseId: string) => {
  if (!houseId) {
    throw new AppError(status.BAD_REQUEST, "distributionHouseId is required");
  }
  const house = await prisma.distributionHouse.findUnique({
    where: { id: houseId },
    include: { area: { include: { region: true } } },
  });
  if (!house) {
    throw new AppError(status.NOT_FOUND, "Distribution house not found");
  }
  if (!isGlobalUser(user)) {
    const allowed = await getAllowedHouseIds(user);
    if (!allowed || !allowed.includes(houseId)) {
      throw new AppError(
        status.FORBIDDEN,
        "Forbidden access! This house is outside your scope.",
      );
    }
  }
  return house;
};

// Payload e point na dile point-level user er nijer point auto nebe,
// BM er moto house-level user ke point select korte hobe.
export const resolvePointId = (
  user: ScopeUser,
  pointId?: string | null,
): string => {
  const resolved = pointId || user.distributionPointId || "";
  if (!resolved) {
    throw new AppError(
      status.BAD_REQUEST,
      "distributionPointId is required (point select korun)",
    );
  }
  return resolved;
};

export const toInt = (value: unknown, fallback = 0): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
};

export const toFloat = (value: unknown, fallback = 0): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
