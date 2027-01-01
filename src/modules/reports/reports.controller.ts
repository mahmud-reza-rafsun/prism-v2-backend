/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { reportsService } from "./reports.service";

const report = (message: string, fn: (req: Request) => Promise<any>) =>
  catchAsync(async (req: Request, res: Response) => {
    const result = await fn(req);
    sendResponse(res, {
      status: status.OK,
      success: true,
      message,
      data: result?.data !== undefined && result?.meta ? result.data : result,
      meta: result?.meta,
    });
  });

const csvDownload = (
  filename: string,
  fn: (req: Request) => Promise<string>,
) =>
  catchAsync(async (req: Request, res: Response) => {
    const csv = await fn(req);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`,
    );
    res.status(status.OK).send(csv);
  });

const getSss = report("SSS report fetched successfully", (req) =>
  reportsService.getSss(req.user, req.query),
);
const getRouteWiseStt = report("Route wise STT report fetched successfully", (req) =>
  reportsService.getRouteWiseStt(req.user, req.query),
);
const getRouteWiseMemo = report("Route wise memo report fetched successfully", (req) =>
  reportsService.getRouteWiseMemo(req.user, req.query),
);
const getByOutlet = report("By outlet report fetched successfully", (req) =>
  reportsService.getByOutlet(req.user, req.query),
);
const getByOutletStt = report("By outlet STT fetched successfully", (req) =>
  reportsService.getByOutletStt(req.user, req.query),
);
const getByOutletMemo = report("By outlet memo fetched successfully", (req) =>
  reportsService.getByOutletMemo(req.user, req.query),
);
const getDsRrs = report("DS RRS report fetched successfully", (req) =>
  reportsService.getDsRrs(req.user, req.query),
);
const createDsRrs = catchAsync(async (req: Request, res: Response) => {
  const result = await reportsService.createDsRrs(req.user, req.body);
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "DS RRS report created successfully",
    data: result,
  });
});

// ADS — ?format=csv dile download, na dile JSON
const getAds = catchAsync(async (req: Request, res: Response) => {
  if (req.query.format === "csv") {
    const csv = await reportsService.getAdsCsv(req.user, req.query);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="ads-report.csv"');
    return res.status(status.OK).send(csv);
  }
  const result = await reportsService.getAdsRows(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "ADS report fetched successfully",
    data: result,
  });
});
const downloadAds = csvDownload("ads-report.csv", (req) =>
  reportsService.getAdsCsv(req.user, req.query),
);
const downloadStt = csvDownload("stt-report.csv", (req) =>
  reportsService.getSttCsv(req.user, req.query),
);

const getBrandWiseSales = report("Brand wise sales fetched successfully", (req) =>
  reportsService.getBrandWiseSales(req.user, req.query),
);
const getRetailerCount = report("Retailer count fetched successfully", (req) =>
  reportsService.getRetailerCount(req.user, req.query),
);
const getStockMovement = report("Stock movement fetched successfully", (req) =>
  reportsService.getStockMovement(req.user, req.query),
);
const getClosingStock = report("Closing stock fetched successfully", (req) =>
  reportsService.getClosingStock(req.user, req.query),
);
const getSalesPlanVsStt = report("Sales plan vs STT fetched successfully", (req) =>
  reportsService.getSalesPlanVsStt(req.user, req.query),
);
const getPriceBook = report("Price book fetched successfully", (req) =>
  reportsService.getPriceBook(req.user, req.query),
);
const getSalesTrend = report("Sales trend fetched successfully", (req) =>
  reportsService.getSalesTrend(req.user, req.query),
);
const getDataEntryStatus = report("Data entry status fetched successfully", (req) =>
  reportsService.getDataEntryStatus(req.user, req.query),
);
const getShipmentDetails = report("Shipment details fetched successfully", (req) =>
  reportsService.getShipmentDetails(req.user, req.query),
);
const getShipmentSummary = report("Shipment summary fetched successfully", (req) =>
  reportsService.getShipmentSummary(req.user, req.query),
);
const getIgtDetails = report("IGT details fetched successfully", (req) =>
  reportsService.getIgtDetails(req.user, req.query),
);
const getIgtSummary = report("IGT summary fetched successfully", (req) =>
  reportsService.getIgtSummary(req.user, req.query),
);
const getSalesStockDetails = report("Sales and stock details fetched successfully", (req) =>
  reportsService.getSalesStockDetails(req.user, req.query),
);
const getSalesStockSummary = report("Sales and stock summary fetched successfully", (req) =>
  reportsService.getSalesStockSummary(req.user, req.query),
);

// QC — schema te QC model nai, tai supported na bole janano hoy
const getQcSummary = catchAsync(async (_req: Request, res: Response) => {
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "QC report is not supported by current schema",
    data: {
      supported: false,
      reason: "Schema te QC model nai — QC table add korle report banano jabe",
    },
  });
});

export const reportsController = {
  getSss,
  getRouteWiseStt,
  getRouteWiseMemo,
  getByOutlet,
  getByOutletStt,
  getByOutletMemo,
  getDsRrs,
  createDsRrs,
  getAds,
  downloadAds,
  downloadStt,
  getBrandWiseSales,
  getRetailerCount,
  getStockMovement,
  getClosingStock,
  getSalesPlanVsStt,
  getPriceBook,
  getSalesTrend,
  getDataEntryStatus,
  getShipmentDetails,
  getShipmentSummary,
  getIgtDetails,
  getIgtSummary,
  getSalesStockDetails,
  getSalesStockSummary,
  getQcSummary,
};
