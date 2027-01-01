/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from "../../database/prisma";
import { ScopeUser } from "./scope";

// Audit log — ke kokhon ki edit korlo. Fail hole main kaj atkabe na.
export const writeAuditLog = async (
  user: ScopeUser | null,
  entry: {
    action: string;
    module: string;
    entity?: string;
    entityId?: string;
    pointId?: string | null;
    details?: any;
  },
) => {
  try {
    const dbUser = user?.id
      ? await prisma.user.findUnique({
          where: { id: user.id },
          select: { name: true, role: true },
        })
      : null;
    await prisma.auditLog.create({
      data: {
        userId: user?.id || null,
        userName: dbUser?.name || null,
        userRole: dbUser?.role || user?.role || null,
        action: entry.action,
        module: entry.module,
        entity: entry.entity || null,
        entityId: entry.entityId || null,
        pointId: entry.pointId || null,
        details: entry.details ?? undefined,
      },
    });
  } catch {
    // audit fail holeo main operation cholbe
  }
};
