/* eslint-disable @typescript-eslint/no-explicit-any */
import { BusinessDateStatus, Role, RouteSubmitState, SalesPlanSource } from "@prisma/client";
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import {
  assertPointAccess,
  getAllowedPointIds,
  resolvePointId,
  ScopeUser,
  toFloat,
  toInt,
} from "../../shared/utils/scope";
import { getDisabledSkuIds } from "../../shared/utils/sku-control";
import { writeAuditLog } from "../../shared/utils/audit-log";

// Web Entry — sudhu Sales entry.
// Mode 1: specific outlet entries [{outletId/retailerCode, sttSkuId, stt, memo}]
// Mode 2: allOutlet — point er sob outlet e ek-i / alada entry
// Mode 3: section + brand wise memo — {section, targetOutlet, successfulCall,
//         classifications, brandEntries[{brandId/brandName, sttSkuId?, quantity}]}
// BM point select kore entry dibe, point-level user er point auto bosbe.
// Sales thousands e pathale payload e unit:"thousand" dite hobe.

const hierarchyNames = (point: any) => ({
  region: point.distributionHouse?.area?.region?.name || "",
  area: point.distributionHouse?.area?.name || "",
  territory: point.territory?.name || "",
  house: point.distributionHouse?.name || "",
  point: point.name || "",
});

// Point er sob outlet (GTC soho) — specific outlet select korar jonno
const getOutletsByPoint = async (user: ScopeUser, query: any) => {
  const pointId = resolvePointId(
    user,
    query.distributionPointId || query.pointId,
  );
  const point = await assertPointAccess(user, pointId);
  const where: any = { distributionPointsId: pointId };
  if (query.routeNumber || query.route)
    where.routeNumber = String(query.routeNumber || query.route);
  if (query.section) where.section = String(query.section);
  if (query.channel) where.channel = String(query.channel);
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { retailerName: { contains: search, mode: "insensitive" } },
      { prismID: { contains: search, mode: "insensitive" } },
      { partnerCode: { contains: search, mode: "insensitive" } },
    ];
  }
  const limit = Math.min(5000, toInt(query.limit, 1000) || 1000);
  const [outlets, totalOutlets, gtcOutlets] = await Promise.all([
    prisma.outlet.findMany({
      where,
      take: limit,
      orderBy: [{ routeNumber: "asc" }, { section: "asc" }, { retailerName: "asc" }],
    }),
    prisma.outlet.count({ where: { distributionPointsId: pointId } }),
    prisma.outlet.count({
      where: { distributionPointsId: pointId, channel: "GTC" },
    }),
  ]);
  return {
    point: { id: point.id, name: point.name, code: point.code },
    totalOutlets,
    gtcOutlets,
    outlets,
  };
};

const resolveSku = async (input: any) => {
  const key = String(input || "").trim();
  if (!key) throw new AppError(status.BAD_REQUEST, "sttSkuId is required");
  const sku = await prisma.sttSku.findFirst({
    where: {
      OR: [{ id: key }, { code: { equals: key, mode: "insensitive" } }],
    },
    include: { brand: { select: { id: true, name: true } } },
  });
  if (!sku) throw new AppError(status.BAD_REQUEST, `Invalid SKU: ${key}`);
  return sku;
};

// Brand wise memo theke SKU ber kora — sttSkuId dile setai,
// na dile brand er prothom active SKU (schema te brand-level sales rakhar jayga nai)
const resolveBrandSku = async (entry: any, notes: string[]) => {
  if (entry.sttSkuId || entry.skuId) {
    return resolveSku(entry.sttSkuId || entry.skuId);
  }
  const brandWhere: any = entry.brandId
    ? { id: entry.brandId }
    : entry.brandName || entry.brand
      ? { name: { equals: String(entry.brandName || entry.brand), mode: "insensitive" } }
      : null;
  if (!brandWhere) {
    throw new AppError(
      status.BAD_REQUEST,
      "brandEntries te brandId/brandName ba sttSkuId lagbe",
    );
  }
  const brand = await prisma.brand.findFirst({ where: brandWhere });
  if (!brand) {
    throw new AppError(
      status.BAD_REQUEST,
      `Brand not found: ${entry.brandId || entry.brandName || entry.brand}`,
    );
  }
  const skus = await prisma.sttSku.findMany({
    where: { brandId: brand.id, isActive: "ACTIVE" },
    orderBy: { name: "asc" },
    include: { brand: { select: { id: true, name: true } } },
  });
  if (skus.length === 0) {
    throw new AppError(
      status.BAD_REQUEST,
      `Brand ${brand.name} er kono active SKU nai`,
    );
  }
  if (skus.length > 1) {
    notes.push(
      `Brand ${brand.name} er ${skus.length}ta SKU ache, sttSkuId na deowai prothom SKU (${skus[0].name}) te entry bosano hoyeche`,
    );
  }
  return skus[0];
};

interface NormalizedEntry {
  outlet: any;
  sku: any;
  stt: number;
  memo: number;
  route: number;
  section: string;
}

const createSalesEntry = async (user: ScopeUser, payload: any) => {
  const notes: string[] = [];
  if (!payload.businessDateId) {
    throw new AppError(status.BAD_REQUEST, "businessDateId is required");
  }
  const businessDate = await prisma.businessDate.findUnique({
    where: { id: payload.businessDateId },
  });
  if (!businessDate) {
    throw new AppError(status.NOT_FOUND, "Business date not found");
  }
  if (businessDate.isClosed === BusinessDateStatus.TRUE) {
    throw new AppError(status.BAD_REQUEST, "Business date is closed");
  }
  // BM point select korbe, point user er point auto
  const pointId = resolvePointId(
    user,
    payload.distributionPointId || payload.pointId,
  );
  const point = await assertPointAccess(user, pointId);
  if (!point.territoryId) {
    throw new AppError(
      status.BAD_REQUEST,
      "Ei point er territory set kora nai, age territory assign korun",
    );
  }
  const names = hierarchyNames(point);
  const multiplier = payload.unit === "thousand" ? 1000 : 1;
  const section = String(payload.section || payload.sectionId || "");

  const normalized: NormalizedEntry[] = [];
  const brandAggregates: {
    sku: any;
    quantity: number;
    memo: number;
    route: number;
  }[] = [];

  // --- Mode 3: section + brand wise memo ---
  const brandEntries: any[] =
    payload.brandEntries || payload.brandMemo || payload.brandWiseMemo || [];
  for (const entry of brandEntries) {
    const sku = await resolveBrandSku(entry, notes);
    brandAggregates.push({
      sku,
      quantity: Math.round(
        toFloat(entry.quantity ?? entry.stt ?? entry.sales) * multiplier,
      ),
      memo: toInt(entry.memo),
      route: toInt(entry.route ?? payload.route, toInt(section)),
    });
  }

  // --- Mode 1/2: outlet entries ---
  const rawEntries: any[] = Array.isArray(payload.entries)
    ? payload.entries
    : [];
  const allOutlet = payload.allOutlet === true || payload.mode === "allOutlet";

  if (allOutlet) {
    const classifications: string[] = Array.isArray(payload.classifications)
      ? payload.classifications.map(String)
      : [];
    const outletWhere: any = { distributionPointsId: pointId };
    if (section) outletWhere.section = section;
    if (payload.routeNumber || payload.route)
      outletWhere.routeNumber = String(payload.routeNumber || payload.route);
    let outlets = await prisma.outlet.findMany({ where: outletWhere });
    if (classifications.length > 0) {
      outlets = outlets.filter((o: any) =>
        classifications.some((c) =>
          [o.channel, o.subChannel, o.clusterType, o.geoClass, o.clusterName]
            .map((v: string) => String(v || "").toLowerCase())
            .includes(c.toLowerCase()),
        ),
      );
    }
    if (outlets.length === 0) {
      throw new AppError(
        status.BAD_REQUEST,
        "Ei point/section/classification e kono outlet pawa jayni",
      );
    }
    const defaultSkuInput =
      payload.sttSkuId || payload.defaultEntry?.sttSkuId;
    const overrideMap = new Map<string, any>();
    for (const e of rawEntries) {
      const key = String(e.outletId || e.retailerCode || "");
      if (key) overrideMap.set(key, e);
    }
    for (const outlet of outlets) {
      const override =
        overrideMap.get(outlet.id) || overrideMap.get(outlet.prismID) || {};
      const skuInput = override.sttSkuId || defaultSkuInput;
      if (!skuInput) {
        throw new AppError(
          status.BAD_REQUEST,
          "allOutlet mode e sttSkuId (ba defaultEntry.sttSkuId) lagbe",
        );
      }
      const sku = await resolveSku(skuInput);
      normalized.push({
        outlet,
        sku,
        stt: Math.round(
          toFloat(
            override.stt ?? payload.stt ?? payload.defaultEntry?.stt,
          ) * multiplier,
        ),
        memo: toInt(
          override.memo ?? payload.memo ?? payload.defaultEntry?.memo,
        ),
        route: toInt(override.route, toInt(outlet.routeNumber)),
        section: outlet.section || section,
      });
    }
  } else {
    for (const entry of rawEntries) {
      let outlet: any = null;
      if (entry.outletId) {
        outlet = await prisma.outlet.findUnique({
          where: { id: entry.outletId },
        });
      } else if (entry.retailerCode) {
        outlet = await prisma.outlet.findFirst({
          where: {
            OR: [
              { prismID: String(entry.retailerCode) },
              { partnerCode: String(entry.retailerCode) },
            ],
          },
        });
      }
      if (!outlet) {
        throw new AppError(
          status.BAD_REQUEST,
          `Outlet not found: ${entry.outletId || entry.retailerCode || "(empty)"}`,
        );
      }
      if (
        outlet.distributionPointsId &&
        outlet.distributionPointsId !== pointId
      ) {
        throw new AppError(
          status.BAD_REQUEST,
          `Outlet ${outlet.prismID} ei point er under e na`,
        );
      }
      const sku = await resolveSku(entry.sttSkuId || payload.sttSkuId);
      normalized.push({
        outlet,
        sku,
        stt: Math.round(toFloat(entry.stt) * multiplier),
        memo: toInt(entry.memo),
        route: toInt(entry.route, toInt(outlet.routeNumber)),
        section: outlet.section || section,
      });
    }
  }

  // Submitted route e entry/edit block — BM/SUPER_ADMIN/ADMIN chara
  const canEditSubmitted = ([Role.BUSINESS_MANAGER, Role.SUPER_ADMIN, Role.ADMIN] as Role[]).includes(user.role);
  if (!canEditSubmitted) {
    const submittedRoutes = await prisma.routeSubmitStatus.findMany({
      where: {
        businessDateId: payload.businessDateId,
        distributionPointId: pointId,
        status: RouteSubmitState.SUBMITTED,
      },
    });
    if (submittedRoutes.length > 0) {
      const entryRoutes = new Set([
        ...normalized.map((n) => n.route),
        ...brandAggregates.map((b) => b.route),
      ]);
      const entrySections = new Set([
        ...normalized.map((n) => n.section).filter(Boolean),
        ...(section ? [section] : []),
      ]);
      const blocked = submittedRoutes.find(
        (r: any) =>
          entryRoutes.has(r.route) ||
          (r.section && entrySections.has(r.section)),
      );
      if (blocked) {
        throw new AppError(
          status.FORBIDDEN,
          `Route ${blocked.route || blocked.section} already submitted, entry/edit block kora ache`,
        );
      }
    }
  }

  if (normalized.length === 0 && brandAggregates.length === 0) {
    throw new AppError(
      status.BAD_REQUEST,
      "entries, allOutlet ba brandEntries — ontoto ekta lagbe",
    );
  }

  // --- ByOutletStt upsert ---
  // Composite unique (retailerCode + businessDateId + sttSkuId), tai
  // ek outlet ek-i din e ekadhik SKU te alada row thakte pare.
  const byOutletResults: any[] = [];
  for (const item of normalized) {
    const retailerCode = item.outlet.prismID;
    const data = {
      region: item.outlet.region || names.region,
      area: item.outlet.area || names.area,
      distributionHouseId: point.distributionHouseId,
      territoryId: point.territoryId,
      distributionPointId: pointId,
      retailerName: item.outlet.retailerName,
      channel: item.outlet.channel,
      subChannel: item.outlet.subChannel,
      cluster: item.outlet.clusterName,
      clusterType: item.outlet.clusterType,
      tpg: item.outlet.tpg,
      stt: item.stt,
      memo: item.memo,
      total: item.stt,
      businessDateId: payload.businessDateId,
      sttSkuId: item.sku.id,
    };
    const row = await prisma.byOutletStt.upsert({
      // Composite unique key — prisma generate er ageo tsc pass er jonno cast
      where: {
        retailerCode_businessDateId_sttSkuId: {
          retailerCode,
          businessDateId: payload.businessDateId,
          sttSkuId: item.sku.id,
        },
      } as any,
      create: { retailerCode, ...data },
      update: data,
    });
    byOutletResults.push(row);
    // Outlet er point link na thakle bosiye deowa
    if (!item.outlet.distributionPointsId) {
      await prisma.outlet.update({
        where: { id: item.outlet.id },
        data: { distributionPointsId: pointId },
      });
    }
  }

  // --- RouteWiseStt / RouteWiseMemo aggregate (date+point+sku+route) ---
  const affectedSkuIds = [
    ...new Set([
      ...normalized.map((n) => n.sku.id),
      ...brandAggregates.map((b) => b.sku.id),
    ]),
  ];
  // Sales Plan SKU on/off — off SKU oi source er aggregate e asbe na
  const [disabledSss, disabledRouteStt, disabledRouteMemo] = await Promise.all([
    getDisabledSkuIds(pointId, SalesPlanSource.SSS),
    getDisabledSkuIds(pointId, SalesPlanSource.ROUTE_WISE_STT),
    getDisabledSkuIds(pointId, SalesPlanSource.ROUTE_WISE_STT_MEMO),
  ]);
  const routeWiseSttResults: any[] = [];
  const routeWiseMemoResults: any[] = [];
  const sssResults: any[] = [];

  for (const skuId of affectedSkuIds) {
    const rows = await prisma.byOutletStt.findMany({
      where: {
        businessDateId: payload.businessDateId,
        distributionPointId: pointId,
        sttSkuId: skuId,
      },
    });
    // Route ber korte outlet map (ByOutletStt te route field nai)
    const outletsForRows = await prisma.outlet.findMany({
      where: { prismID: { in: rows.map((r: any) => r.retailerCode) } },
      select: { prismID: true, routeNumber: true, section: true },
    });
    const outletMap = new Map<string, any>(
      outletsForRows.map((o: any) => [o.prismID, o]),
    );
    const groups = new Map<number, { stt: number; memoOutlets: number; outlets: number }>();
    for (const row of rows) {
      const route = toInt(outletMap.get(row.retailerCode)?.routeNumber);
      const group = groups.get(route) || { stt: 0, memoOutlets: 0, outlets: 0 };
      group.stt += row.stt;
      group.outlets += 1;
      if (row.memo > 0) group.memoOutlets += 1;
      groups.set(route, group);
    }
    // Brand wise quantity group e jog (outlet entry na thakleo aggregate hobe)
    for (const brandAgg of brandAggregates.filter((b) => b.sku.id === skuId)) {
      const group = groups.get(brandAgg.route) || {
        stt: 0,
        memoOutlets: 0,
        outlets: 0,
      };
      group.stt += brandAgg.quantity;
      if (brandAgg.memo > 0) group.memoOutlets += brandAgg.memo;
      groups.set(brandAgg.route, group);
    }
    if (groups.size === 0) groups.set(0, { stt: 0, memoOutlets: 0, outlets: 0 });

    for (const [route, group] of groups) {
      const sttWhere = {
        businessDateId: payload.businessDateId,
        distributionPointId: pointId,
        sttSkuId: skuId,
        route,
      };
      const existingStt = await prisma.routeWiseStt.findFirst({
        where: sttWhere,
      });
      const routeWiseStt = disabledRouteStt.has(skuId)
        ? existingStt
        : existingStt
          ? await prisma.routeWiseStt.update({
              where: { id: existingStt.id },
              data: { totalStt: group.stt, ...names },
            })
          : await prisma.routeWiseStt.create({
              data: { ...sttWhere, totalStt: group.stt, ...names },
            });
      if (routeWiseStt && !disabledRouteStt.has(skuId))
        routeWiseSttResults.push(routeWiseStt);

      // Target outlet / successful call — payload dile setai, na dile hisab theke
      const routeOutletCount = await prisma.outlet.count({
        where: {
          distributionPointsId: pointId,
          ...(route ? { routeNumber: String(route) } : {}),
          ...(section ? { section } : {}),
        },
      });
      const target =
        payload.targetOutlet !== undefined
          ? toInt(payload.targetOutlet)
          : routeOutletCount;
      const successfulCall =
        payload.successfulCall !== undefined
          ? toInt(payload.successfulCall)
          : group.memoOutlets;
      const memoWhere = { ...sttWhere };
      const existingMemo = await prisma.routeWiseMemo.findFirst({
        where: memoWhere,
      });
      const routeWiseMemo = disabledRouteMemo.has(skuId)
        ? existingMemo
        : existingMemo
          ? await prisma.routeWiseMemo.update({
              where: { id: existingMemo.id },
              data: { target, successfulCall, ...names },
            })
          : await prisma.routeWiseMemo.create({
              data: { ...memoWhere, target, successfulCall, ...names },
            });
      if (routeWiseMemo && !disabledRouteMemo.has(skuId))
        routeWiseMemoResults.push(routeWiseMemo);

      // --- SSS aggregate — sales korlei SSS e show hobe ---
      const sss = disabledSss.has(skuId)
        ? null
        : await upsertSalesSummary({
        businessDate,
        point,
        pointId,
        skuId,
        route,
        section: section || "A",
        routeWiseStt,
        routeWiseMemo,
        byOutletRow: byOutletResults.find((r: any) => r.sttSkuId === skuId),
        group,
        notes,
      });
      if (sss) sssResults.push(sss);
    }
  }

  await writeAuditLog(user, {
    action: "SALES_ENTRY",
    module: "WEB_ENTRY",
    entity: "ByOutletStt",
    pointId,
    details: {
      businessDateId: payload.businessDateId,
      entries: normalized.length,
      brandEntries: brandAggregates.length,
    },
  });
  return {
    businessDateId: payload.businessDateId,
    distributionPointId: pointId,
    section: section || null,
    entriesProcessed: normalized.length,
    brandEntriesProcessed: brandAggregates.length,
    byOutlet: byOutletResults,
    routeWiseStt: routeWiseSttResults,
    routeWiseMemo: routeWiseMemoResults,
    salesSummaryStatement: sssResults,
    notes,
  };
};

// SSS upsert — schema te RouteSection + RetailerPrice FK badhyotamulok,
// tai na thakle chain baniye neowa hoy (auto FinalSubmit draft soho,
// jeta pore point er Final Submit e reuse/update hobe).
const upsertSalesSummary = async (args: {
  businessDate: any;
  point: any;
  pointId: string;
  skuId: string;
  route: number;
  section: string;
  routeWiseStt: any;
  routeWiseMemo: any;
  byOutletRow: any;
  group: { stt: number; memoOutlets: number; outlets: number };
  notes: string[];
}) => {
  const {
    businessDate,
    point,
    pointId,
    skuId,
    route,
    section,
    routeWiseStt,
    routeWiseMemo,
    group,
    notes,
  } = args;

  // Retailer price — point er price, na thakle SKU er price, na thakle 0 diye create
  let retailerPrice = await prisma.retailerPrice.findFirst({
    where: { distributionPointId: pointId },
    orderBy: { updatedAt: "desc" },
  });
  if (!retailerPrice) {
    const sku = await prisma.sttSku.findUnique({
      where: { id: skuId },
      include: { retailerPrice: true },
    });
    retailerPrice = sku?.retailerPrice || null;
  }
  if (!retailerPrice) {
    retailerPrice = await prisma.retailerPrice.create({
      data: { price: 0, distributionPointId: pointId },
    });
    notes.push(
      "Ei point er retailer price set chilo na, SSS er jonno price 0 diye record banano hoyeche — price book e price bosale value hisab thik hobe",
    );
  }

  // RouteSection chain — byOutlet row na thakle (brand-only entry) SSS skip
  let byOutletRow = args.byOutletRow;
  if (!byOutletRow) {
    byOutletRow = await prisma.byOutletStt.findFirst({
      where: {
        businessDateId: businessDate.id,
        distributionPointId: pointId,
        sttSkuId: skuId,
      },
    });
  }
  if (!byOutletRow) {
    notes.push(
      "Brand wise entry te outlet row na thakay SSS aggregate ei SKU te banano jayni (route wise STT/memo update hoyeche)",
    );
    return null;
  }

  let routeSection = await prisma.routeSection.findFirst({
    where: {
      distributionPointsId: pointId,
      routeWiseSttsId: routeWiseStt.id,
      routeWiseMemosId: routeWiseMemo.id,
    },
  });
  if (!routeSection) {
    // Auto FinalSubmit draft — point pore final submit dile eta-i update hobe
    const dateKey = new Date(businessDate.businessDate)
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, "");
    const sttNumber = `AUTO-${dateKey}-${pointId.slice(0, 8)}-${section}`;
    let finalSubmit = await prisma.finalSubmit.findUnique({
      where: { sttNumber },
    });
    if (!finalSubmit) {
      finalSubmit = await prisma.finalSubmit.create({
        data: {
          date: businessDate.businessDate,
          point: point.name,
          sttNumber,
          value: 0,
          status: "PENDING",
          businessDateId: businessDate.id,
          sectionId: section,
          distributionPointId: pointId,
        },
      });
    }
    routeSection = await prisma.routeSection.create({
      data: {
        routeNumber: route,
        distributionPointsId: pointId,
        routeWiseMemosId: routeWiseMemo.id,
        routeWiseSttsId: routeWiseStt.id,
        byOutletSttId: byOutletRow.id,
        finalSubmitId: finalSubmit.id,
      },
    });
  }

  const totalVolume = group.stt;
  const totalValue = totalVolume * toFloat(retailerPrice.price);
  const existing = await prisma.salesSummaryStatement.findFirst({
    where: {
      businessDateId: businessDate.id,
      routeSectionId: routeSection.id,
      sttSkuId: skuId,
    },
  });
  const data = {
    noOfOutlets: group.outlets,
    noOfMemos: group.memoOutlets,
    totalVolume,
    totalValue,
    netValue: totalValue,
    sectionId: section,
    retailerPriceId: retailerPrice.id,
  };
  if (existing) {
    return prisma.salesSummaryStatement.update({
      where: { id: existing.id },
      data,
    });
  }
  return prisma.salesSummaryStatement.create({
    data: {
      ...data,
      businessDateId: businessDate.id,
      routeSectionId: routeSection.id,
      sttSkuId: skuId,
    },
  });
};

// Date + point onujayi web entry summary
const getSummary = async (user: ScopeUser, query: any) => {
  const pointId = query.distributionPointId || query.pointId;
  const where: any = {};
  if (query.businessDateId) where.businessDateId = query.businessDateId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) where.distributionPointId = { in: allowed };
  }
  const [byOutlet, routeWiseStt, routeWiseMemo] = await Promise.all([
    prisma.byOutletStt.findMany({
      where,
      include: { sttSku: { select: { id: true, name: true, code: true } } },
      orderBy: { retailerName: "asc" },
    }),
    prisma.routeWiseStt.findMany({
      where,
      include: { sttSku: { select: { id: true, name: true, code: true } } },
    }),
    prisma.routeWiseMemo.findMany({
      where,
      include: { sttSku: { select: { id: true, name: true, code: true } } },
    }),
  ]);
  const totals = {
    totalStt: byOutlet.reduce((s: number, r: any) => s + r.stt, 0),
    totalMemo: byOutlet.reduce((s: number, r: any) => s + r.memo, 0),
    outletsWithEntry: byOutlet.length,
    routeWiseTotalStt: routeWiseStt.reduce(
      (s: number, r: any) => s + r.totalStt,
      0,
    ),
    targetOutlet: routeWiseMemo.reduce((s: number, r: any) => s + r.target, 0),
    successfulCall: routeWiseMemo.reduce(
      (s: number, r: any) => s + r.successfulCall,
      0,
    ),
  };
  return { totals, byOutlet, routeWiseStt, routeWiseMemo };
};


// Business date resolve — businessDateId ba date string dutai cholbe
const resolveBusinessDate = async (input: any) => {
  const id = input.businessDateId;
  const dateValue = input.date || input.businessDate;
  let businessDate: any = null;
  if (id) {
    businessDate = await prisma.businessDate.findUnique({ where: { id } });
  } else if (dateValue) {
    const parsed = new Date(dateValue);
    if (!Number.isNaN(parsed.getTime())) {
      businessDate = await prisma.businessDate.findFirst({
        where: {
          businessDate: {
            gte: new Date(parsed.toISOString().slice(0, 10)),
            lt: new Date(
              new Date(parsed.toISOString().slice(0, 10)).getTime() +
                24 * 60 * 60 * 1000,
            ),
          },
        },
      });
    }
  }
  if (!businessDate) {
    throw new AppError(status.NOT_FOUND, "Business date not found");
  }
  return businessDate;
};

// Sync Data — date+point er entry theke aggregate/SSS/route-wise refresh
const syncData = async (user: ScopeUser, payload: any) => {
  const businessDate = await resolveBusinessDate(payload);
  const pointId = resolvePointId(
    user,
    payload.distributionPointId || payload.pointId,
  );
  const point = await assertPointAccess(user, pointId);
  const names = hierarchyNames(point);
  const notes: string[] = [];

  const rows = await prisma.byOutletStt.findMany({
    where: { businessDateId: businessDate.id, distributionPointId: pointId },
  });
  const existingRouteWise = await prisma.routeWiseStt.findMany({
    where: { businessDateId: businessDate.id, distributionPointId: pointId },
  });
  const skuIds = [
    ...new Set([
      ...rows.map((r: any) => r.sttSkuId),
      ...existingRouteWise.map((r: any) => r.sttSkuId),
    ]),
  ];
  const outletsForRows = await prisma.outlet.findMany({
    where: { prismID: { in: rows.map((r: any) => r.retailerCode) } },
    select: { prismID: true, routeNumber: true, section: true },
  });
  const outletMap = new Map<string, any>(outletsForRows.map((o: any) => [o.prismID, o]));

  // Sales Plan SKU on/off — off SKU oi source er aggregate e asbe na
  const [disabledSss, disabledRouteStt, disabledRouteMemo] = await Promise.all([
    getDisabledSkuIds(pointId, SalesPlanSource.SSS),
    getDisabledSkuIds(pointId, SalesPlanSource.ROUTE_WISE_STT),
    getDisabledSkuIds(pointId, SalesPlanSource.ROUTE_WISE_STT_MEMO),
  ]);
  const routeWiseSttResults: any[] = [];
  const routeWiseMemoResults: any[] = [];
  const sssResults: any[] = [];

  for (const skuId of skuIds) {
    const skuRows = rows.filter((r: any) => r.sttSkuId === skuId);
    const groups = new Map<number, { stt: number; memoOutlets: number; outlets: number }>();
    for (const row of skuRows) {
      const route = toInt(outletMap.get(row.retailerCode)?.routeNumber);
      const group = groups.get(route) || { stt: 0, memoOutlets: 0, outlets: 0 };
      group.stt += row.stt;
      group.outlets += 1;
      if (row.memo > 0) group.memoOutlets += 1;
      groups.set(route, group);
    }
    // Brand-only entry te outlet row thake na — existing total komano hobe na
    for (const existing of existingRouteWise.filter(
      (r: any) => r.sttSkuId === skuId,
    )) {
      if (!groups.has(existing.route)) {
        groups.set(existing.route, {
          stt: existing.totalStt,
          memoOutlets: 0,
          outlets: 0,
        });
      }
    }

    for (const [route, group] of groups) {
      const where = {
        businessDateId: businessDate.id,
        distributionPointId: pointId,
        sttSkuId: skuId,
        route,
      };
      const existingStt = await prisma.routeWiseStt.findFirst({ where });
      const routeWiseStt = existingStt
        ? await prisma.routeWiseStt.update({
            where: { id: existingStt.id },
            data: { totalStt: group.stt, ...names },
          })
        : await prisma.routeWiseStt.create({
            data: { ...where, totalStt: group.stt, ...names },
          });
      routeWiseSttResults.push(routeWiseStt);

      const routeOutletCount = await prisma.outlet.count({
        where: {
          distributionPointsId: pointId,
          ...(route ? { routeNumber: String(route) } : {}),
        },
      });
      const existingMemo = await prisma.routeWiseMemo.findFirst({ where });
      const routeWiseMemo = existingMemo
        ? await prisma.routeWiseMemo.update({
            where: { id: existingMemo.id },
            data: {
              target: existingMemo.target || routeOutletCount,
              successfulCall: Math.max(
                existingMemo.successfulCall,
                group.memoOutlets,
              ),
              ...names,
            },
          })
        : await prisma.routeWiseMemo.create({
            data: {
              ...where,
              target: routeOutletCount,
              successfulCall: group.memoOutlets,
              ...names,
            },
          });
      routeWiseMemoResults.push(routeWiseMemo);

      const sss = disabledSss.has(skuId)
        ? null
        : await upsertSalesSummary({
        businessDate,
        point,
        pointId,
        skuId,
        route,
        section: "A",
        routeWiseStt,
        routeWiseMemo,
        byOutletRow: skuRows[0],
        group,
        notes,
      });
      if (sss) sssResults.push(sss);
    }
  }

  return {
    synced: true,
    syncedAt: new Date().toISOString(),
    businessDateId: businessDate.id,
    distributionPointId: pointId,
    entriesSynced: rows.length,
    routeWiseStt: routeWiseSttResults,
    routeWiseMemo: routeWiseMemoResults,
    salesSummaryStatement: sssResults,
    notes,
  };
};

// Route status list — point er route/section onujayi Pending/Submitted
const getRouteStatus = async (user: ScopeUser, query: any) => {
  const businessDate = await resolveBusinessDate(query);
  const pointId = resolvePointId(
    user,
    query.distributionPointId || query.pointId,
  );
  await assertPointAccess(user, pointId);
  const [outlets, statuses] = await Promise.all([
    prisma.outlet.findMany({
      where: { distributionPointsId: pointId },
      select: { routeNumber: true, section: true },
    }),
    prisma.routeSubmitStatus.findMany({
      where: { businessDateId: businessDate.id, distributionPointId: pointId },
    }),
  ]);
  const routeMap = new Map<string, any>();
  for (const outlet of outlets) {
    const route = toInt(outlet.routeNumber);
    const section = outlet.section || "";
    const key = `${route}|${section}`;
    if (!routeMap.has(key)) {
      routeMap.set(key, {
        route,
        section,
        status: RouteSubmitState.PENDING,
        outletCount: 0,
        submittedById: null,
        submittedAt: null,
      });
    }
    routeMap.get(key).outletCount += 1;
  }
  for (const row of statuses) {
    const key = `${row.route}|${row.section}`;
    const existing = routeMap.get(key) || {
      route: row.route,
      section: row.section,
      outletCount: 0,
    };
    routeMap.set(key, {
      ...existing,
      id: row.id,
      status: row.status,
      submittedById: row.submittedById,
      submittedAt: row.submittedAt,
    });
  }
  const routes = [...routeMap.values()].sort(
    (a, b) => a.route - b.route || String(a.section).localeCompare(String(b.section)),
  );
  return {
    businessDateId: businessDate.id,
    distributionPointId: pointId,
    routes,
    allSubmitted:
      routes.length > 0 &&
      routes.every((r) => r.status === RouteSubmitState.SUBMITTED),
  };
};

// Route Final Submit — Web Entry er bhitor thekei, Pending -> Submitted
const routeFinalSubmit = async (user: ScopeUser, payload: any) => {
  const businessDate = await resolveBusinessDate(payload);
  const pointId = resolvePointId(
    user,
    payload.distributionPointId || payload.pointId,
  );
  await assertPointAccess(user, pointId);
  const route = toInt(payload.route ?? payload.routeNumber);
  const section = String(payload.section || payload.sectionId || "");
  if (!route && !section) {
    throw new AppError(status.BAD_REQUEST, "route or section is required");
  }
  const existing = await prisma.routeSubmitStatus.findFirst({
    where: {
      businessDateId: businessDate.id,
      distributionPointId: pointId,
      route,
      section,
    },
  });
  if (existing && existing.status === RouteSubmitState.SUBMITTED) {
    throw new AppError(status.BAD_REQUEST, "Route already submitted");
  }
  const data = {
    status: RouteSubmitState.SUBMITTED,
    submittedById: user.id,
    submittedAt: new Date(),
  };
  const result = existing
    ? await prisma.routeSubmitStatus.update({
        where: { id: existing.id },
        data,
      })
    : await prisma.routeSubmitStatus.create({
        data: {
          businessDateId: businessDate.id,
          distributionPointId: pointId,
          route,
          section,
          ...data,
        },
      });
  const routeStatus = await getRouteStatus(user, {
    businessDateId: businessDate.id,
    distributionPointId: pointId,
  });
  return { ...result, allSubmitted: routeStatus.allSubmitted, routes: routeStatus.routes };
};

export const webEntryService = {
  getOutletsByPoint,
  createSalesEntry,
  getSummary,
  syncData,
  getRouteStatus,
  routeFinalSubmit,
  resolveBusinessDate,
};
