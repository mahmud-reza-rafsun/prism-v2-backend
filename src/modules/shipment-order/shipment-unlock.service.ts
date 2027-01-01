/* eslint-disable @typescript-eslint/no-explicit-any */
import { Role, ShipmentDateStatus } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { assertHouseAccess, ScopeUser } from "../../shared/utils/scope";

// Shipment unlock — date chole gele shipment abar unlock kore deowa.
// Schema te CX_ADMIN role nai, tai ADMIN kei CX Admin dhora hoyeche.
// Unlock approve sudhu SUPER_ADMIN + ADMIN, request onno role o korte parbe.

const getOrderOrThrow = async (id: string) => {
  const order = await prisma.shipmentOrder.findUnique({
    where: { id },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } },
      shipmentDate: true,
    },
  });
  if (!order) throw new AppError(status.NOT_FOUND, "Shipment order not found");
  return order;
};

// Unlock request — sob authenticated role, kintu nijer house scope er moddhe
const requestUnlock = async (user: ScopeUser, id: string) => {
  const order = await getOrderOrThrow(id);
  await assertHouseAccess(user, order.distributionHouseId);
  if (!order.isFinalized && !order.unlockRequested) {
    throw new AppError(
      status.BAD_REQUEST,
      "Shipment order is already unlocked",
    );
  }
  return prisma.shipmentOrder.update({
    where: { id },
    data: { unlockRequested: true },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } },
    },
  });
};

// Unlock approve — sudhu SUPER_ADMIN + ADMIN (CX Admin).
// isFinalized false kore deowa hoy, linked shipment date reopen hoy,
// chaile notun targetDate o bosano jay.
const unlockShipment = async (user: ScopeUser, id: string, payload: any) => {
  if (user.role !== Role.SUPER_ADMIN && user.role !== Role.ADMIN) {
    throw new AppError(
      status.FORBIDDEN,
      "Forbidden access! Only CX Admin / Super Admin can unlock shipment.",
    );
  }
  const order = await getOrderOrThrow(id);
  const data: any = { isFinalized: false, unlockRequested: false };
  if (payload?.targetDate || payload?.newTargetDate) {
    const targetDate = new Date(payload.targetDate || payload.newTargetDate);
    if (Number.isNaN(targetDate.getTime())) {
      throw new AppError(status.BAD_REQUEST, "Invalid targetDate");
    }
    data.targetDate = targetDate;
  }
  const [updated] = await prisma.$transaction([
    prisma.shipmentOrder.update({
      where: { id },
      data,
      include: {
        shipmentSku: { select: { id: true, name: true, code: true } },
        distributionHouse: { select: { id: true, name: true } },
        shipmentDate: true,
      },
    }),
    // Linked shipment date gulo reopen kore deowa
    prisma.shipmentDate.updateMany({
      where: { shipmentOrderId: order.id },
      data: { isClosed: ShipmentDateStatus.FALSE },
    }),
  ]);
  return updated;
};

// Unlock request list — sudhu SUPER_ADMIN + ADMIN (route eo enforce kora)
const getUnlockRequests = async (query: any) => {
  const where: any = { unlockRequested: true };
  if (query.distributionHouseId)
    where.distributionHouseId = query.distributionHouseId;
  if (query.from || query.to) {
    where.targetDate = {};
    if (query.from) where.targetDate.gte = new Date(query.from);
    if (query.to) where.targetDate.lte = new Date(query.to);
  }
  return prisma.shipmentOrder.findMany({
    where,
    orderBy: { targetDate: "asc" },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } },
      shipmentDate: true,
    },
  });
};

export const shipmentUnlockService = {
  requestUnlock,
  unlockShipment,
  getUnlockRequests,
};
