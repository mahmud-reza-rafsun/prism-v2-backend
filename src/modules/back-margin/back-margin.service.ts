/* eslint-disable @typescript-eslint/no-explicit-any */
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAuditLog } from "../../shared/utils/audit-log";
import {
  assertHouseAccess,
  assertPointAccess,
  getAllowedHouseIds,
  getAllowedPointIds,
  isGlobalUser,
  ScopeUser,
  toFloat,
  toInt,
} from "../../shared/utils/scope";
import { buildTextPdf, PdfLine } from "./back-margin.pdf";

// Back Margin:
// 1. Letter upload/list/download — file DB te base64 (max 5 MB)
// 2. Top Sheet — month er family wise sales, margin rate, margin amount
//    (sales RouteWiseStt theke, value retailer price diye)
// Upload: FINANCE_CONTROLLER / ACCOUNTS_OFFICER / BM / CX (ADMIN) / SUPER
// View: sob role, nijer scope er moddhe. houseId+pointId dutoi null
// hole company-wide letter — sob role dekhte parbe.

// Prisma client regenerate na howa porjonto notun model any diye access
const db = prisma as any;

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const parseMonthYear = (query: any) => {
  const now = new Date();
  const month = query.month ? toInt(query.month) : now.getUTCMonth() + 1;
  const year = query.year ? toInt(query.year) : now.getUTCFullYear();
  if (month < 1 || month > 12) {
    throw new AppError(status.BAD_REQUEST, "month must be between 1 and 12");
  }
  if (year < 2000 || year > 2100) {
    throw new AppError(status.BAD_REQUEST, "year is invalid");
  }
  return { month, year };
};

const letterSelect = {
  id: true,
  houseId: true,
  pointId: true,
  month: true,
  year: true,
  title: true,
  fileName: true,
  fileUrl: true,
  mimeType: true,
  fileSize: true,
  marginRate: true,
  uploadedById: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

const enrichLetters = async (letters: any[]) => {
  const pointIds = [...new Set(letters.map((l) => l.pointId).filter(Boolean))];
  const houseIds = [...new Set(letters.map((l) => l.houseId).filter(Boolean))];
  const uploaderIds = [
    ...new Set(letters.map((l) => l.uploadedById).filter(Boolean)),
  ];
  const [points, houses, uploaders, withContent] = await Promise.all([
    pointIds.length
      ? prisma.distributionPoints.findMany({
          where: { id: { in: pointIds } },
          select: { id: true, name: true, code: true },
        })
      : [],
    houseIds.length
      ? prisma.distributionHouse.findMany({
          where: { id: { in: houseIds } },
          select: { id: true, name: true, code: true },
        })
      : [],
    uploaderIds.length
      ? prisma.user.findMany({
          where: { id: { in: uploaderIds } },
          select: { id: true, name: true, email: true, role: true },
        })
      : [],
    letters.length
      ? db.backMarginLetter.findMany({
          where: { id: { in: letters.map((l) => l.id) }, contentBase64: { not: null } },
          select: { id: true },
        })
      : [],
  ]);
  const pointMap = new Map(points.map((p: any) => [p.id, p]));
  const houseMap = new Map(houses.map((h: any) => [h.id, h]));
  const uploaderMap = new Map(uploaders.map((u: any) => [u.id, u]));
  const contentIds = new Set(withContent.map((l: any) => l.id));
  return letters.map((letter) => ({
    ...letter,
    point: letter.pointId ? pointMap.get(letter.pointId) || null : null,
    house: letter.houseId ? houseMap.get(letter.houseId) || null : null,
    uploadedBy: letter.uploadedById
      ? uploaderMap.get(letter.uploadedById) || null
      : null,
    hasFile: contentIds.has(letter.id) || Boolean(letter.fileUrl),
    downloadPath: `/back-margin/letters/${letter.id}/download`,
  }));
};

// Scope where: global sob, baki ra nijer point/house er letter +
// company-wide (dutoi null) + nijer upload kora
const scopeWhere = async (user: ScopeUser) => {
  if (isGlobalUser(user)) return {};
  const [allowedPoints, allowedHouses] = await Promise.all([
    getAllowedPointIds(user),
    getAllowedHouseIds(user),
  ]);
  return {
    OR: [
      { pointId: { in: allowedPoints || [] } },
      { pointId: null, houseId: { in: allowedHouses || [] } },
      { pointId: null, houseId: null },
      { uploadedById: user.id },
    ],
  };
};

const getLetters = async (user: ScopeUser, query: any) => {
  const where: any = { ...(await scopeWhere(user)) };
  if (query.month) where.month = toInt(query.month);
  if (query.year) where.year = toInt(query.year);
  if (query.status) where.status = String(query.status).toUpperCase();
  const pointId = query.pointId || query.distributionPointId;
  const houseId = query.houseId || query.distributionHouseId;
  if (pointId) {
    const point = await assertPointAccess(user, pointId);
    // Point er letter + oi house er house-level letter dutoi asbe
    where.AND = [
      {
        OR: [
          { pointId },
          { pointId: null, houseId: point.distributionHouseId },
        ],
      },
    ];
  } else if (houseId) {
    await assertHouseAccess(user, houseId);
    where.houseId = houseId;
  }
  const letters = await db.backMarginLetter.findMany({
    where,
    select: letterSelect,
    orderBy: [{ year: "desc" }, { month: "desc" }, { createdAt: "desc" }],
  });
  const data = await enrichLetters(letters);
  return { data, total: data.length };
};

const decodeBase64 = (input: any) => {
  let raw = String(input || "").trim();
  let mimeType: string | null = null;
  const dataUrlMatch = raw.match(/^data:([^;,]+);base64,(.*)$/s);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1];
    raw = dataUrlMatch[2];
  }
  raw = raw.replace(/\s/g, "");
  if (!raw || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw) || raw.length % 4 !== 0) {
    throw new AppError(status.BAD_REQUEST, "contentBase64 is not valid base64");
  }
  const buffer = Buffer.from(raw, "base64");
  if (!buffer.length) {
    throw new AppError(status.BAD_REQUEST, "contentBase64 is empty");
  }
  if (buffer.length > MAX_FILE_BYTES) {
    throw new AppError(
      status.BAD_REQUEST,
      `File size limit ${MAX_FILE_BYTES / (1024 * 1024)} MB cross koreche`,
    );
  }
  return { base64: raw, buffer, mimeType };
};

const createLetter = async (user: ScopeUser, payload: any) => {
  const { month, year } = parseMonthYear(payload);
  const title = String(payload.title || "").trim();
  const fileName = String(payload.fileName || "").trim();
  if (!title) throw new AppError(status.BAD_REQUEST, "title is required");
  if (!fileName) throw new AppError(status.BAD_REQUEST, "fileName is required");
  if (!payload.contentBase64 && !payload.fileUrl) {
    throw new AppError(status.BAD_REQUEST, "contentBase64 or fileUrl is required");
  }
  const decoded = payload.contentBase64 ? decodeBase64(payload.contentBase64) : null;

  let pointId: string | null = payload.pointId || payload.distributionPointId || null;
  let houseId: string | null = payload.houseId || payload.distributionHouseId || null;
  if (pointId) {
    const point = await assertPointAccess(user, pointId);
    houseId = houseId || point.distributionHouseId;
  }
  if (houseId) await assertHouseAccess(user, houseId);
  if (!pointId && !houseId && !isGlobalUser(user)) {
    // Scope theke auto bosano: point user -> point, BM -> house
    pointId = user.distributionPointId || null;
    houseId = user.distributionHouseId || null;
    if (pointId && !houseId) {
      const point = await prisma.distributionPoints.findUnique({
        where: { id: pointId },
        select: { distributionHouseId: true },
      });
      houseId = point?.distributionHouseId || null;
    }
  }

  const marginRate =
    payload.marginRate !== undefined && payload.marginRate !== null
      ? toFloat(payload.marginRate, Number.NaN)
      : null;
  if (marginRate !== null && (!Number.isFinite(marginRate) || marginRate < 0 || marginRate > 100)) {
    throw new AppError(status.BAD_REQUEST, "marginRate must be between 0 and 100");
  }

  const saved = await db.backMarginLetter.create({
    data: {
      houseId,
      pointId,
      month,
      year,
      title,
      fileName,
      fileUrl: payload.fileUrl ? String(payload.fileUrl) : null,
      contentBase64: decoded ? decoded.base64 : null,
      mimeType: payload.mimeType || decoded?.mimeType || null,
      fileSize: decoded ? decoded.buffer.length : null,
      marginRate,
      uploadedById: user.id,
      status: "UPLOADED",
    },
    select: letterSelect,
  });
  await writeAuditLog(user, {
    action: "BACK_MARGIN_LETTER_UPLOAD",
    module: "BACK_MARGIN",
    entity: "BackMarginLetter",
    entityId: saved.id,
    pointId,
    details: { title, fileName, month, year, houseId, fileSize: saved.fileSize, marginRate },
  });
  const [enriched] = await enrichLetters([saved]);
  return enriched;
};

const getLetterForDownload = async (user: ScopeUser, id: string) => {
  const letter = await db.backMarginLetter.findUnique({ where: { id } });
  if (!letter) throw new AppError(status.NOT_FOUND, "Back margin letter not found");
  if (!isGlobalUser(user) && letter.uploadedById !== user.id) {
    if (letter.pointId) {
      await assertPointAccess(user, letter.pointId);
    } else if (letter.houseId) {
      await assertHouseAccess(user, letter.houseId);
    }
    // pointId+houseId dutoi null hole company-wide, sobai download parbe
  }
  return letter;
};

// ---------- Top Sheet ----------

const getTopSheet = async (user: ScopeUser, query: any) => {
  const { month, year } = parseMonthYear(query);
  const pointId = query.pointId || query.distributionPointId;
  const houseId = query.houseId || query.distributionHouseId;

  let pointIds: string[] | null = null;
  let point: any = null;
  let house: any = null;
  if (pointId) {
    point = await assertPointAccess(user, pointId);
    pointIds = [pointId];
    house = point.distributionHouse;
  } else if (houseId) {
    house = await assertHouseAccess(user, houseId);
    const points = await prisma.distributionPoints.findMany({
      where: { distributionHouseId: houseId },
      select: { id: true },
    });
    pointIds = points.map((p: any) => p.id);
  } else {
    pointIds = await getAllowedPointIds(user);
  }

  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month, 1));
  const businessDates = await prisma.businessDate.findMany({
    where: { businessDate: { gte: monthStart, lt: monthEnd } },
    select: { id: true },
  });

  const rows = businessDates.length
    ? await prisma.routeWiseStt.findMany({
        where: {
          businessDateId: { in: businessDates.map((d: any) => d.id) },
          ...(pointIds ? { distributionPointId: { in: pointIds } } : {}),
        },
        include: {
          sttSku: {
            select: {
              id: true,
              name: true,
              family: { select: { id: true, name: true } },
              retailerPrice: { select: { price: true } },
            },
          },
        },
      })
    : [];

  // Margin rate: query te dile setai, na dile oi month er letter er rate
  let marginRate: number | null =
    query.marginRate !== undefined ? toFloat(query.marginRate, Number.NaN) : null;
  if (marginRate !== null && (!Number.isFinite(marginRate) || marginRate < 0 || marginRate > 100)) {
    throw new AppError(status.BAD_REQUEST, "marginRate must be between 0 and 100");
  }
  if (marginRate === null) {
    const letterWhere: any = { month, year, marginRate: { not: null } };
    if (pointId) letterWhere.OR = [{ pointId }, { pointId: null, houseId: house?.id }];
    else if (houseId) letterWhere.houseId = houseId;
    const letter = await db.backMarginLetter.findFirst({
      where: letterWhere,
      orderBy: { createdAt: "desc" },
      select: { marginRate: true },
    });
    marginRate = letter?.marginRate ?? null;
  }

  const familyMap = new Map<string, any>();
  for (const row of rows) {
    const family = row.sttSku?.family;
    const key = family?.id || "unknown";
    const group = familyMap.get(key) || {
      familyId: family?.id || null,
      family: family?.name || "Unknown",
      salesQty: 0,
      salesValue: 0,
    };
    group.salesQty += row.totalStt;
    group.salesValue += row.totalStt * toFloat(row.sttSku?.retailerPrice?.price);
    familyMap.set(key, group);
  }
  const data = [...familyMap.values()]
    .map((group) => ({
      ...group,
      salesValue: Number(group.salesValue.toFixed(2)),
      marginRate,
      marginAmount:
        marginRate === null
          ? null
          : Number(((group.salesValue * marginRate) / 100).toFixed(2)),
    }))
    .sort((a, b) => b.salesValue - a.salesValue);

  const totalSalesQty = data.reduce((s, d) => s + d.salesQty, 0);
  const totalSalesValue = Number(
    data.reduce((s, d) => s + d.salesValue, 0).toFixed(2),
  );
  return {
    month,
    year,
    pointId: pointId || null,
    point: point ? { id: point.id, name: point.name, code: point.code } : null,
    houseId: house?.id || houseId || null,
    house: house ? { id: house.id, name: house.name, code: house.code } : null,
    marginRate,
    data,
    totals: {
      totalSalesQty,
      totalSalesValue,
      totalMarginAmount:
        marginRate === null
          ? null
          : Number(((totalSalesValue * marginRate) / 100).toFixed(2)),
    },
    note:
      marginRate === null
        ? "Margin rate paowa jayni — query te marginRate din ba letter upload er somoy marginRate din"
        : "Sales RouteWiseStt theke, value SKU retailer price diye hisab kora",
  };
};

const getTopSheetPdf = async (user: ScopeUser, query: any) => {
  const sheet = await getTopSheet(user, query);
  const money = (value: number | null) =>
    value === null ? "-" : value.toLocaleString("en-US", { minimumFractionDigits: 2 });
  const pad = (value: string, width: number) =>
    value.length >= width ? value.slice(0, width) : value + " ".repeat(width - value.length);
  const padLeft = (value: string, width: number) =>
    value.length >= width ? value : " ".repeat(width - value.length) + value;

  const lines: PdfLine[] = [
    { text: "Back Margin Top Sheet", size: 16, bold: true },
    {
      text: `Month: ${sheet.month}/${sheet.year}` +
        (sheet.point ? `   Point: ${sheet.point.name}` : "") +
        (sheet.house ? `   House: ${sheet.house.name}` : ""),
      size: 11,
    },
    {
      text: `Margin Rate: ${sheet.marginRate === null ? "-" : `${sheet.marginRate}%`}`,
      size: 11,
    },
    { text: "" },
    {
      text:
        pad("Family", 28) +
        padLeft("Sales Qty", 14) +
        padLeft("Sales Value", 16) +
        padLeft("Margin %", 12) +
        padLeft("Margin Amount", 16),
      bold: true,
    },
    { text: "-".repeat(86) },
    ...sheet.data.map((row: any) => ({
      text:
        pad(row.family, 28) +
        padLeft(String(row.salesQty), 14) +
        padLeft(money(row.salesValue), 16) +
        padLeft(row.marginRate === null ? "-" : String(row.marginRate), 12) +
        padLeft(money(row.marginAmount), 16),
    })),
    { text: "-".repeat(86) },
    {
      text:
        pad("Total", 28) +
        padLeft(String(sheet.totals.totalSalesQty), 14) +
        padLeft(money(sheet.totals.totalSalesValue), 16) +
        padLeft(sheet.marginRate === null ? "-" : String(sheet.marginRate), 12) +
        padLeft(money(sheet.totals.totalMarginAmount), 16),
      bold: true,
    },
  ];
  return {
    buffer: buildTextPdf(lines),
    fileName: `back-margin-top-sheet-${sheet.year}-${String(sheet.month).padStart(2, "0")}.pdf`,
    sheet,
  };
};

export const backMarginService = {
  getLetters,
  createLetter,
  getLetterForDownload,
  getTopSheet,
  getTopSheetPdf,
};
