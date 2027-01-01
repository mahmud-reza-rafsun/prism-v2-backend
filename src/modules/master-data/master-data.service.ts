/* eslint-disable @typescript-eslint/no-explicit-any */
import { BusinessDateStatus } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { ScopeUser } from "../../shared/utils/scope";

// Master data — segment/family/brand/sku/business-date list.
// Egulo reference data, sob role dekhte parbe. Business date create/close
// sudhu admin/BM (route e checkAuth diye enforce kora).

const getSegments = async () => {
  return prisma.segment.findMany({
    orderBy: { name: "asc" },
    include: { family: { select: { id: true, name: true } } },
  });
};

const getFamilies = async (query: any) => {
  const where: any = {};
  if (query.segmentId) where.segmentId = query.segmentId;
  return prisma.family.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      segment: { select: { id: true, name: true } },
      brands: { select: { id: true, name: true } },
    },
  });
};

const getBrands = async (query: any) => {
  const where: any = {};
  if (query.familyId) where.familyId = query.familyId;
  if (query.segmentId) where.family = { segmentId: query.segmentId };
  if (query.search)
    where.name = { contains: String(query.search), mode: "insensitive" };
  return prisma.brand.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      family: {
        select: {
          id: true,
          name: true,
          segment: { select: { id: true, name: true } },
        },
      },
    },
  });
};

const getSttSkus = async (query: any) => {
  const where: any = {};
  if (query.brandId) where.brandId = query.brandId;
  if (query.familyId) where.familyId = query.familyId;
  if (query.segmentId) where.segmentId = query.segmentId;
  if (query.isActive) where.isActive = query.isActive;
  if (query.search) {
    where.OR = [
      { name: { contains: String(query.search), mode: "insensitive" } },
      { code: { contains: String(query.search), mode: "insensitive" } },
    ];
  }
  return prisma.sttSku.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      brand: { select: { id: true, name: true } },
      family: { select: { id: true, name: true } },
      segment: { select: { id: true, name: true } },
      retailerPrice: { select: { id: true, price: true } },
    },
  });
};

const getShipmentSkus = async (query: any) => {
  const where: any = {};
  if (query.isActive) where.isActive = query.isActive;
  if (query.search) {
    where.OR = [
      { name: { contains: String(query.search), mode: "insensitive" } },
      { code: { contains: String(query.search), mode: "insensitive" } },
    ];
  }
  return prisma.shipmentSku.findMany({ where, orderBy: { name: "asc" } });
};

const getStockSkus = async (query: any) => {
  const where: any = {};
  if (query.brandId) where.brandId = query.brandId;
  if (query.search) {
    where.OR = [
      { name: { contains: String(query.search), mode: "insensitive" } },
      { code: { contains: String(query.search), mode: "insensitive" } },
    ];
  }
  return prisma.stockManagementSku.findMany({
    where,
    orderBy: { name: "asc" },
  });
};

const getBusinessDates = async (query: any) => {
  const where: any = {};
  if (query.isClosed) where.isClosed = query.isClosed;
  if (query.from || query.to) {
    where.businessDate = {};
    if (query.from) where.businessDate.gte = new Date(query.from);
    if (query.to) where.businessDate.lte = new Date(query.to);
  }
  return prisma.businessDate.findMany({
    where,
    orderBy: { businessDate: "desc" },
  });
};

const getBusinessDateById = async (id: string) => {
  const result = await prisma.businessDate.findUnique({ where: { id } });
  if (!result) throw new AppError(status.NOT_FOUND, "Business date not found");
  return result;
};

// Notun business date khola — default open (isClosed=FALSE),
// schema default TRUE thakleo entry korar jonno open rakha hoy.
const createBusinessDate = async (_user: ScopeUser, payload: any) => {
  const rawDate = payload.businessDate || payload.date;
  if (!rawDate) {
    throw new AppError(status.BAD_REQUEST, "businessDate is required");
  }
  const businessDate = new Date(rawDate);
  if (Number.isNaN(businessDate.getTime())) {
    throw new AppError(status.BAD_REQUEST, "Invalid businessDate");
  }
  const existing = await prisma.businessDate.findUnique({
    where: { businessDate },
  });
  if (existing) {
    throw new AppError(status.CONFLICT, "Business date already exists");
  }
  return prisma.businessDate.create({
    data: {
      businessDate,
      date: payload.date ? new Date(payload.date) : businessDate,
      isClosed:
        payload.isClosed === BusinessDateStatus.TRUE
          ? BusinessDateStatus.TRUE
          : BusinessDateStatus.FALSE,
    },
  });
};

const closeBusinessDate = async (id: string) => {
  await getBusinessDateById(id);
  return prisma.businessDate.update({
    where: { id },
    data: { isClosed: BusinessDateStatus.TRUE },
  });
};

const updateBusinessDate = async (id: string, payload: any) => {
  await getBusinessDateById(id);
  const data: any = {};
  if (payload.isClosed) {
    if (
      payload.isClosed !== BusinessDateStatus.TRUE &&
      payload.isClosed !== BusinessDateStatus.FALSE
    ) {
      throw new AppError(
        status.BAD_REQUEST,
        "isClosed must be TRUE or FALSE",
      );
    }
    data.isClosed = payload.isClosed;
  }
  if (payload.businessDate) data.businessDate = new Date(payload.businessDate);
  return prisma.businessDate.update({ where: { id }, data });
};

export const masterDataService = {
  getSegments,
  getFamilies,
  getBrands,
  getSttSkus,
  getShipmentSkus,
  getStockSkus,
  getBusinessDates,
  getBusinessDateById,
  createBusinessDate,
  closeBusinessDate,
  updateBusinessDate,
};
