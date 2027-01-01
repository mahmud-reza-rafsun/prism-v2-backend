/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from "../../database/prisma";
import { getPagination } from "../../shared/utils/pagination";
import { PERMISSIONS } from "../../shared/utils/permissions";
import { getAllowedPointIds, ScopeUser } from "../../shared/utils/scope";

// Enterprise system module — permission matrix + audit log (search/filter/export)

const getPermissions = async (user: ScopeUser) => ({
  role: user.role,
  permissions: PERMISSIONS,
});

const auditWhere = async (user: ScopeUser, query: any) => {
  const where: any = {};
  if (query.module) where.module = String(query.module).toUpperCase();
  if (query.action) where.action = String(query.action).toUpperCase();
  if (query.userId) where.userId = query.userId;
  if (query.pointId || query.distributionPointId)
    where.pointId = query.pointId || query.distributionPointId;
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
    where.OR = [
      { userName: { contains: search, mode: "insensitive" } },
      { action: { contains: search, mode: "insensitive" } },
      { entity: { contains: search, mode: "insensitive" } },
    ];
  }
  // Scope: global chara nijer point er audit
  const allowed = await getAllowedPointIds(user);
  if (allowed !== null && !where.pointId) {
    where.OR = [...(where.OR || []), { pointId: { in: allowed } }, { userId: user.id }];
  }
  return where;
};

const getAuditLogs = async (user: ScopeUser, query: any) => {
  const where = await auditWhere(user, query);
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.count({ where }),
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const getAuditLogCsv = async (user: ScopeUser, query: any) => {
  const where = await auditWhere(user, query);
  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 10000,
  });
  const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    "DateTime,User,Role,Action,Module,Entity,EntityId,PointId,Details",
    ...rows.map((r: any) =>
      [
        r.createdAt.toISOString(),
        r.userName,
        r.userRole,
        r.action,
        r.module,
        r.entity,
        r.entityId,
        r.pointId,
        r.details ? JSON.stringify(r.details) : "",
      ]
        .map(esc)
        .join(","),
    ),
  ];
  return lines.join("\n");
};

export const systemService = { getPermissions, getAuditLogs, getAuditLogCsv };
