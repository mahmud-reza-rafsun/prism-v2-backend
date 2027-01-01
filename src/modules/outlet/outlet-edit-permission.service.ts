/* eslint-disable @typescript-eslint/no-explicit-any */
import { Role, UserStatus } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAuditLog } from "../../shared/utils/audit-log";
import {
  assertPointAccess,
  getAllowedPointIds,
  ScopeUser,
} from "../../shared/utils/scope";

// Outlet edit privilege — BM permission grant korlei onno user outlet edit
// korte parbe, tar age na. BM / CX Admin (ADMIN) / Super Admin sorasori
// edit korte pare ebong permission grant/revoke-o korte pare.
// Permission pointId diye scope kora jay: pointId thakle shudhu oi point-er
// outlet, na thakle user-er nijer scope-er sob outlet edit kora jabe.

export const OUTLET_EDIT_DIRECT_ROLES: Role[] = [
  Role.BUSINESS_MANAGER,
  Role.ADMIN,
  Role.SUPER_ADMIN,
];

export const isOutletEditDirectRole = (role: Role): boolean =>
  OUTLET_EDIT_DIRECT_ROLES.includes(role);

const permissionInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      distributionPointId: true,
      distributionHouseId: true,
      territoryId: true,
      distributionPoint: { select: { id: true, name: true, code: true } },
    },
  },
  granter: { select: { id: true, name: true, email: true, role: true } },
  point: { select: { id: true, name: true, code: true } },
};

const assertGrantor = (actor: ScopeUser) => {
  if (!isOutletEditDirectRole(actor.role)) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! Shudhu BM / CX Admin / Super Admin outlet edit permission dite parbe.",
    );
  }
};

// BM shudhu nijer scope-er (house/territory/point) user-ke grant korte parbe,
// CX/Super Admin sobaike. Scope field khali thakle BM kaukei pabe na
// (baki module-er scope niyom-er sathei mil rekhe).
const isTargetInActorScope = async (
  actor: ScopeUser,
  target: {
    distributionPointId: string | null;
    distributionHouseId: string | null;
    territoryId: string | null;
    areaId: string | null;
    regionId: string | null;
  },
): Promise<boolean> => {
  if (actor.role === Role.SUPER_ADMIN || actor.role === Role.ADMIN) return true;
  if (
    actor.distributionHouseId &&
    target.distributionHouseId === actor.distributionHouseId
  )
    return true;
  if (actor.territoryId && target.territoryId === actor.territoryId) return true;
  if (actor.areaId && target.areaId === actor.areaId) return true;
  if (actor.regionId && target.regionId === actor.regionId) return true;
  if (target.distributionPointId) {
    const allowed = await getAllowedPointIds(actor);
    if (allowed === null || allowed.includes(target.distributionPointId))
      return true;
  }
  return false;
};

// Nijer permission obostha — frontend Edit button show/hide-er jonno.
const getMyPermission = async (user: ScopeUser) => {
  const direct = isOutletEditDirectRole(user.role);
  const permissions = direct
    ? []
    : await prisma.outletEditPermission.findMany({
        where: { userId: user.id, revokedAt: null },
        include: permissionInclude,
        orderBy: { grantedAt: "desc" },
      });
  const unscoped = permissions.some((p: any) => !p.pointId);
  return {
    userId: user.id,
    role: user.role,
    canEdit: direct || permissions.length > 0,
    isDirectEditor: direct,
    canGrant: direct,
    // null mane point-seema nai (direct editor ba unscoped permission),
    // tobe unscoped holeo nijer scope-er baire outlet edit hobe na.
    pointIds:
      direct || unscoped
        ? null
        : permissions.map((p: any) => p.pointId as string),
    permissions,
  };
};

// Outlet edit-er age backend check — permission na thakle 403.
// point-scoped permission thakle oi point-er outlet scope-er baire holeo
// edit hobe (BM oi point-er jonnoi permission diyeche).
const assertCanEditOutlet = async (
  user: ScopeUser,
  outletPointId: string | null,
): Promise<{ via: "direct" | "permission"; permission: any | null }> => {
  if (isOutletEditDirectRole(user.role)) {
    return { via: "direct", permission: null };
  }
  const permission = await prisma.outletEditPermission.findFirst({
    where: {
      userId: user.id,
      revokedAt: null,
      OR: [
        { pointId: null },
        ...(outletPointId ? [{ pointId: outletPointId }] : []),
      ],
    },
    orderBy: { grantedAt: "desc" },
  });
  if (!permission) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! Outlet edit permission nai — BM permission dile edit korte parben.",
    );
  }
  return { via: "permission", permission };
};

// BM/CX/Super permission list dekhbe. BM shudhu nijer deowa ba nijer
// scope-er point-er permission dekhbe, CX/Super sob.
const listPermissions = async (actor: ScopeUser, query: any) => {
  assertGrantor(actor);
  const where: any = {};
  if (query.activeOnly === "true" || query.activeOnly === true) {
    where.revokedAt = null;
  }
  if (query.userId) where.userId = String(query.userId);
  if (actor.role === Role.BUSINESS_MANAGER) {
    const allowed = await getAllowedPointIds(actor);
    where.OR = [
      { grantedBy: actor.id },
      ...(allowed && allowed.length > 0
        ? [{ pointId: { in: allowed } }]
        : []),
    ];
  }
  return prisma.outletEditPermission.findMany({
    where,
    include: permissionInclude,
    orderBy: { grantedAt: "desc" },
  });
};

// Grant deowar jonno user list — BM /user list dekhte pare na bole alada
// endpoint. Direct editor (BM/CX/Super) bad, karon tader permission lage na.
const listGrantableUsers = async (actor: ScopeUser, query: any) => {
  assertGrantor(actor);
  const where: any = {
    isDeleted: false,
    status: UserStatus.ACTIVE,
    role: { notIn: OUTLET_EDIT_DIRECT_ROLES },
  };
  if (query.search) {
    const search = String(query.search);
    where.AND = [
      {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ],
      },
    ];
  }
  if (actor.role === Role.BUSINESS_MANAGER) {
    const allowed = await getAllowedPointIds(actor);
    const scopeOr: any[] = [];
    if (actor.distributionHouseId)
      scopeOr.push({ distributionHouseId: actor.distributionHouseId });
    if (actor.territoryId) scopeOr.push({ territoryId: actor.territoryId });
    if (actor.areaId) scopeOr.push({ areaId: actor.areaId });
    if (actor.regionId) scopeOr.push({ regionId: actor.regionId });
    if (allowed && allowed.length > 0)
      scopeOr.push({ distributionPointId: { in: allowed } });
    // Scope na thakle BM kono user pabe na
    where.AND = [...(where.AND || []), { OR: scopeOr.length ? scopeOr : [{ id: "" }] }];
  }
  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      distributionPointId: true,
      distributionHouseId: true,
      territoryId: true,
      distributionPoint: { select: { id: true, name: true, code: true } },
      territory: { select: { id: true, name: true } },
      distributionHouse: { select: { id: true, name: true } },
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    take: 500,
  });
  // Kar kar active permission ache, seta soho ferot — UI-te Grant/Revoke sajate
  const active = await prisma.outletEditPermission.findMany({
    where: { userId: { in: users.map((u: any) => u.id) }, revokedAt: null },
    select: { id: true, userId: true, pointId: true, grantedBy: true, grantedAt: true },
  });
  return users.map((u: any) => ({
    ...u,
    outletEditPermissions: active.filter((p: any) => p.userId === u.id),
    hasOutletEditPermission: active.some((p: any) => p.userId === u.id),
  }));
};

const grantPermission = async (actor: ScopeUser, payload: any) => {
  assertGrantor(actor);
  const userId = payload?.userId ? String(payload.userId) : "";
  if (!userId) {
    throw new AppError(status.BAD_REQUEST, "userId is required");
  }
  const pointId = payload?.pointId
    ? String(payload.pointId)
    : payload?.distributionPointId
      ? String(payload.distributionPointId)
      : null;

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.isDeleted || target.status !== UserStatus.ACTIVE) {
    throw new AppError(status.NOT_FOUND, "User not found or not active");
  }
  if (isOutletEditDirectRole(target.role)) {
    throw new AppError(
      status.BAD_REQUEST,
      "Ei user BM/CX/Super Admin — sorasori outlet edit korte pare, permission lage na.",
    );
  }
  if (!(await isTargetInActorScope(actor, target))) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! Ei user apnar scope-er baire.",
    );
  }
  if (pointId) {
    await assertPointAccess(actor, pointId);
  }

  const existing = await prisma.outletEditPermission.findFirst({
    where: { userId, pointId },
    orderBy: { grantedAt: "desc" },
  });
  if (existing && !existing.revokedAt) {
    const permission = await prisma.outletEditPermission.findUnique({
      where: { id: existing.id },
      include: permissionInclude,
    });
    return { permission, alreadyGranted: true };
  }

  const permission = existing
    ? await prisma.outletEditPermission.update({
        where: { id: existing.id },
        data: {
          grantedBy: actor.id,
          grantedAt: new Date(),
          revokedAt: null,
          revokedBy: null,
        },
        include: permissionInclude,
      })
    : await prisma.outletEditPermission.create({
        data: { userId, grantedBy: actor.id, pointId },
        include: permissionInclude,
      });

  await writeAuditLog(actor, {
    action: "OUTLET_EDIT_PERMISSION_GRANTED",
    module: "OUTLET",
    entity: "OutletEditPermission",
    entityId: permission.id,
    pointId,
    details: {
      targetUserId: target.id,
      targetUserName: target.name,
      targetRole: target.role,
      pointId,
      reactivated: Boolean(existing),
    },
  });
  return { permission, alreadyGranted: false };
};

const revokePermission = async (
  actor: ScopeUser,
  userId: string,
  pointId?: string | null,
) => {
  assertGrantor(actor);
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) throw new AppError(status.NOT_FOUND, "User not found");

  const active = await prisma.outletEditPermission.findMany({
    where: {
      userId,
      revokedAt: null,
      ...(pointId ? { pointId } : {}),
    },
  });
  if (active.length === 0) {
    throw new AppError(
      status.NOT_FOUND,
      "Ei user-er active outlet edit permission nai.",
    );
  }
  // BM nijer deowa ba nijer scope-er user-er permission revoke korte parbe
  const canRevoke =
    actor.role !== Role.BUSINESS_MANAGER ||
    active.some((p: any) => p.grantedBy === actor.id) ||
    (await isTargetInActorScope(actor, target));
  if (!canRevoke) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! Ei permission revoke korar onumoti nai.",
    );
  }

  const now = new Date();
  await prisma.outletEditPermission.updateMany({
    where: { id: { in: active.map((p: any) => p.id) } },
    data: { revokedAt: now, revokedBy: actor.id },
  });
  for (const p of active) {
    await writeAuditLog(actor, {
      action: "OUTLET_EDIT_PERMISSION_REVOKED",
      module: "OUTLET",
      entity: "OutletEditPermission",
      entityId: p.id,
      pointId: p.pointId,
      details: {
        targetUserId: target.id,
        targetUserName: target.name,
        targetRole: target.role,
        pointId: p.pointId,
        grantedBy: p.grantedBy,
        grantedAt: p.grantedAt,
      },
    });
  }
  return {
    userId,
    revokedCount: active.length,
    revokedAt: now,
    revokedBy: actor.id,
  };
};

export const outletEditPermissionService = {
  getMyPermission,
  assertCanEditOutlet,
  listPermissions,
  listGrantableUsers,
  grantPermission,
  revokePermission,
};
