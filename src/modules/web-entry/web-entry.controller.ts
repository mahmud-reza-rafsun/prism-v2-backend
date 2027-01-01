import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { webEntryService } from "./web-entry.service";

const getOutletsByPoint = catchAsync(async (req: Request, res: Response) => {
  const query = { ...req.query, distributionPointId: req.params.pointId || req.query.distributionPointId };
  const result = await webEntryService.getOutletsByPoint(req.user, query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Point outlets fetched successfully",
    data: result,
  });
});

const createSalesEntry = catchAsync(async (req: Request, res: Response) => {
  const result = await webEntryService.createSalesEntry(req.user, req.body);
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "Sales entry saved successfully",
    data: result,
  });
});

const getSummary = catchAsync(async (req: Request, res: Response) => {
  const result = await webEntryService.getSummary(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Web entry summary fetched successfully",
    data: result,
  });
});


const syncData = catchAsync(async (req: Request, res: Response) => {
  const result = await webEntryService.syncData(req.user, req.body || {});
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Data synced successfully",
    data: result,
  });
});

const getRouteStatus = catchAsync(async (req: Request, res: Response) => {
  const result = await webEntryService.getRouteStatus(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Route status fetched successfully",
    data: result,
  });
});

const routeFinalSubmit = catchAsync(async (req: Request, res: Response) => {
  const result = await webEntryService.routeFinalSubmit(req.user, req.body || {});
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Route final submitted successfully",
    data: result,
  });
});

export const webEntryController = {
  getOutletsByPoint,
  createSalesEntry,
  getSummary,
  syncData,
  getRouteStatus,
  routeFinalSubmit,
};
