/* eslint-disable @typescript-eslint/no-explicit-any */
import { SalesPlanSource } from "@prisma/client";
import { prisma } from "../../database/prisma";

// Sales Plan SKU on/off — point + source onujayi off kora SKU ber kora.
// Row na thakle default ON dhora hoy.
// SHIPMENT_ORDER source e sttSkuId field e ShipmentSku id thake
// (Shipment Order entry ShipmentSku diye hoy), baki source e SttSku id.

// Prisma generate er ageo tsc pass er jonno cast (enum e ache)
export const SHIPMENT_ORDER_SOURCE = "SHIPMENT_ORDER" as SalesPlanSource;

export const SALES_PLAN_SOURCES: SalesPlanSource[] = [
  SalesPlanSource.SHIPMENT,
  SalesPlanSource.SSS,
  SalesPlanSource.ROUTE_WISE_STT,
  SalesPlanSource.ROUTE_WISE_STT_MEMO,
  SHIPMENT_ORDER_SOURCE,
];

export const parseSalesPlanSource = (value: any): SalesPlanSource | null => {
  const key = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  const aliases: Record<string, SalesPlanSource> = {
    SHIPMENT: SalesPlanSource.SHIPMENT,
    SSS: SalesPlanSource.SSS,
    S_TRIPLE_S: SalesPlanSource.SSS,
    ROUTE_WISE_STT: SalesPlanSource.ROUTE_WISE_STT,
    ROUTE_STT: SalesPlanSource.ROUTE_WISE_STT,
    ROUTE_WISE_STT_MEMO: SalesPlanSource.ROUTE_WISE_STT_MEMO,
    ROUTE_WISE_MEMO: SalesPlanSource.ROUTE_WISE_STT_MEMO,
    ROUTE_MEMO: SalesPlanSource.ROUTE_WISE_STT_MEMO,
    SHIPMENT_ORDER: SHIPMENT_ORDER_SOURCE,
    SHIPMENTORDER: SHIPMENT_ORDER_SOURCE,
  };
  return aliases[key] || null;
};

// Ek point er ek source e off kora SKU id gula
export const getDisabledSkuIds = async (
  pointId: string,
  source: SalesPlanSource,
): Promise<Set<string>> => {
  const rows = await prisma.salesPlanSkuControl.findMany({
    where: { pointId, source, isEnabled: false },
    select: { sttSkuId: true },
  });
  return new Set(rows.map((r: any) => r.sttSkuId));
};
