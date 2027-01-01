/* eslint-disable @typescript-eslint/no-explicit-any */
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAuditLog } from "../../shared/utils/audit-log";
import { getAllowedPointIds, ScopeUser } from "../../shared/utils/scope";
import {
  buildTemplateWorkbook,
  parseOutletWorkbook,
  ParsedOutletRow,
  validateParsedRow,
} from "./outlet-upload.parser";

// Retailer/Outlet Excel upload — Outlet_Code (prismID) dhore upsert,
// duplicate hobe na. Point naam dhore DistributionPoints-e match hoy
// (territory/house diye disambiguate), na mille row error. Route/Section
// Outlet-er nijer string field (alada master table nai), tai khali kina
// ar section A/B/D kina check hoy.

interface UploadError {
  row: number;
  outletCode: string;
  reason: string;
}

interface ValidRow {
  row: ParsedOutletRow;
  isNew: boolean;
  data: Record<string, any>;
}

const norm = (value?: string | null) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

const analyze = async (user: ScopeUser, buffer: Buffer, fileName: string) => {
  const parsed = parseOutletWorkbook(buffer);
  if (!parsed) {
    throw new AppError(
      status.BAD_REQUEST,
      "Excel file-e Outlet_Code header pawa jayni. Template download kore oi format-e upload korun.",
    );
  }
  if (parsed.rows.length === 0) {
    throw new AppError(status.BAD_REQUEST, "Excel file-e kono data row nai.");
  }

  const [points, allowedPointIds] = await Promise.all([
    prisma.distributionPoints.findMany({
      select: {
        id: true,
        name: true,
        territory: { select: { name: true } },
        distributionHouse: { select: { name: true } },
      },
    }),
    getAllowedPointIds(user),
  ]);

  const codes = parsed.rows.map((r) => r.outletCode).filter(Boolean);
  const existing = await prisma.outlet.findMany({
    where: { prismID: { in: codes } },
    select: { prismID: true },
  });
  const existingCodes = new Set(existing.map((o: any) => o.prismID));

  // Notun outlet-er sttSkuId Excel-e nai, model-e required — prothom
  // active STT SKU boshe; update-e ager sttSkuId-i thake (overwrite na).
  const hasNew = parsed.rows.some(
    (r) => r.outletCode && !existingCodes.has(r.outletCode),
  );
  const defaultSku = hasNew
    ? await prisma.sttSku.findFirst({
        where: { isActive: "ACTIVE" },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      })
    : null;

  const errors: UploadError[] = [];
  const valid: ValidRow[] = [];
  const seenCodes = new Map<string, number>();

  for (const row of parsed.rows) {
    const reasons = validateParsedRow(row);

    if (row.outletCode) {
      const firstRow = seenCodes.get(row.outletCode);
      if (firstRow !== undefined) {
        reasons.push(
          `Outlet_Code '${row.outletCode}' file-e duplicate (row ${firstRow}-eo ache)`,
        );
      } else {
        seenCodes.set(row.outletCode, row.rowNumber);
      }
    }

    // Point mapping — naam dhore, territory/house diye narrow
    let pointId: string | null = null;
    if (row.data.point) {
      let candidates = points.filter(
        (p: any) => norm(p.name) === norm(row.data.point),
      );
      if (candidates.length > 1 && row.data.territory) {
        const narrowed = candidates.filter(
          (p: any) => norm(p.territory?.name) === norm(row.data.territory),
        );
        if (narrowed.length > 0) candidates = narrowed;
      }
      if (candidates.length > 1 && row.data.house) {
        const narrowed = candidates.filter(
          (p: any) =>
            norm(p.distributionHouse?.name) === norm(row.data.house),
        );
        if (narrowed.length > 0) candidates = narrowed;
      }
      if (candidates.length === 0) {
        reasons.push(
          `Point '${row.data.point}' system-e pawa jayni (age point banate hobe)`,
        );
      } else if (candidates.length > 1) {
        reasons.push(
          `Point '${row.data.point}' ekadhik ache, Territory/House diye alada kora jayni`,
        );
      } else {
        pointId = candidates[0].id;
        if (allowedPointIds !== null && !allowedPointIds.includes(pointId)) {
          reasons.push(
            `Point '${row.data.point}' apnar scope-er baire, upload kora jabe na`,
          );
        }
      }
    }

    const isNew = Boolean(row.outletCode) && !existingCodes.has(row.outletCode);
    if (isNew && !defaultSku) {
      reasons.push(
        "Notun outlet banate active STT SKU master data lagbe, system-e nai",
      );
    }

    if (reasons.length > 0) {
      errors.push({
        row: row.rowNumber,
        outletCode: row.outletCode,
        reason: reasons.join("; "),
      });
      continue;
    }

    const data: Record<string, any> = { ...row.data };
    data.distributionPointsId = pointId;
    if (isNew && defaultSku) data.sttSkuId = defaultSku.id;
    valid.push({ row, isNew, data });
  }

  const newCount = valid.filter((v) => v.isNew).length;
  return {
    fileName,
    sheetName: parsed.sheetName,
    totalRows: parsed.rows.length,
    validCount: valid.length,
    newCount,
    updateCount: valid.length - newCount,
    errorCount: errors.length,
    errors: errors.slice(0, 500),
    errorsTruncated: errors.length > 500,
    valid,
    allErrors: errors,
  };
};

const previewUpload = async (
  user: ScopeUser,
  buffer: Buffer,
  fileName: string,
) => {
  const result = await analyze(user, buffer, fileName);
  return {
    fileName: result.fileName,
    sheetName: result.sheetName,
    totalRows: result.totalRows,
    validCount: result.validCount,
    newCount: result.newCount,
    updateCount: result.updateCount,
    errorCount: result.errorCount,
    errors: result.errors,
    errorsTruncated: result.errorsTruncated,
  };
};

const confirmUpload = async (
  user: ScopeUser,
  buffer: Buffer,
  fileName: string,
) => {
  const result = await analyze(user, buffer, fileName);
  let createdCount = 0;
  let updatedCount = 0;
  const errors: UploadError[] = [...result.allErrors];

  for (const { row, isNew, data } of result.valid) {
    try {
      const { prismID, ...rest } = data;
      await prisma.outlet.upsert({
        where: { prismID },
        create: { prismID, ...rest } as any,
        // update-e sttSkuId rest-e nai (shudhu create-e boshe), tai
        // ager sttSkuId overwrite hobe na
        update: rest as any,
      });
      if (isNew) createdCount++;
      else updatedCount++;
    } catch (error: any) {
      errors.push({
        row: row.rowNumber,
        outletCode: row.outletCode,
        reason: `Save hoyni: ${error?.message || "unknown error"}`,
      });
    }
  }

  await writeAuditLog(user, {
    action: "OUTLET_UPLOAD",
    module: "retailer",
    entity: "Outlet",
    details: {
      fileName,
      sheetName: result.sheetName,
      totalRows: result.totalRows,
      created: createdCount,
      updated: updatedCount,
      errorCount: errors.length,
    },
  });

  return {
    fileName,
    sheetName: result.sheetName,
    totalRows: result.totalRows,
    validCount: result.validCount,
    newCount: result.newCount,
    updateCount: result.updateCount,
    createdCount,
    updatedCount,
    errorCount: errors.length,
    errors: errors.slice(0, 500),
    errorsTruncated: errors.length > 500,
  };
};

const getTemplate = () => buildTemplateWorkbook();

export const outletUploadService = {
  previewUpload,
  confirmUpload,
  getTemplate,
};
