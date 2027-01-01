import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { qcService } from "./qc.service";

const getShipmentOrderChecks = catchAsync(async (req: Request, res: Response) => {
  const result = await qcService.getShipmentOrderChecks(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "QC shipment order checks fetched successfully",
    data: result,
  });
});

const upsertShipmentOrderCheck = catchAsync(async (req: Request, res: Response) => {
  const result = await qcService.upsertShipmentOrderCheck(req.user, req.body);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "QC shipment order check saved successfully",
    data: result,
  });
});

const getDataEntries = catchAsync(async (req: Request, res: Response) => {
  const result = await qcService.getDataEntries(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "QC data entries fetched successfully",
    data: result,
  });
});

const upsertDataEntry = catchAsync(async (req: Request, res: Response) => {
  const result = await qcService.upsertDataEntry(req.user, req.body);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "QC data entry saved successfully",
    data: result,
  });
});

const getSalesStock = catchAsync(async (req: Request, res: Response) => {
  const result = await qcService.getSalesStock(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "QC sales & stock fetched successfully",
    data: result,
  });
});

const getSummary = catchAsync(async (req: Request, res: Response) => {
  const result = await qcService.getSummary(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "QC summary fetched successfully",
    data: result,
  });
});

export const qcController = {
  getShipmentOrderChecks,
  upsertShipmentOrderCheck,
  getDataEntries,
  upsertDataEntry,
  getSalesStock,
  getSummary,
};
