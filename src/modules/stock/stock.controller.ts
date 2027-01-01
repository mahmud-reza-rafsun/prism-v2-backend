/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { stockService } from "./stock.service";

const respond = (
  message: string,
  code: number,
  fn: (req: Request) => Promise<any>,
) =>
  catchAsync(async (req: Request, res: Response) => {
    const result = await fn(req);
    sendResponse(res, {
      status: code,
      success: true,
      message,
      data: result?.data ?? result,
      meta: result?.meta,
    });
  });

const getStockManagement = respond("Stock management fetched successfully", status.OK, (req) =>
  stockService.getStockManagement(req.user, req.query),
);
const createStockEntry = respond("Stock entry saved successfully", status.CREATED, (req) =>
  stockService.upsertStockEntry(req.user, req.body),
);
const getStockReport = respond("Stock report fetched successfully", status.OK, (req) =>
  stockService.getStockReport(req.user, req.query),
);
const getIgtList = respond("IGT list fetched successfully", status.OK, (req) =>
  stockService.getIgtList(req.user, req.query),
);
const createIgt = respond("IGT created successfully", status.CREATED, (req) =>
  stockService.createIgt(req.user, req.body),
);
const updateIgtStatus = respond("IGT status updated successfully", status.OK, (req) =>
  stockService.updateIgtStatus(req.user, req.params.id as string, req.body),
);
const acceptIgt = respond("IGT accepted successfully", status.OK, (req) =>
  stockService.updateIgtStatus(req.user, req.params.id as string, req.body || {}, "accept"),
);
const rejectIgt = respond("IGT rejected successfully", status.OK, (req) =>
  stockService.updateIgtStatus(req.user, req.params.id as string, req.body || {}, "reject"),
);
const getOwnPointDistribution = respond("Own point distribution fetched successfully", status.OK, (req) =>
  stockService.getOwnPointDistribution(req.user, req.query),
);
const createOwnPointEntry = respond("Own point distribution saved successfully", status.CREATED, (req) =>
  stockService.createOwnPointEntry(req.user, req.body),
);
const transferOwnPoint = respond("Point to point transfer completed successfully", status.OK, (req) =>
  stockService.transferOwnPoint(req.user, req.body),
);

const getTransferReport = respond("Stock transfer report fetched successfully", status.OK, (req) =>
  stockService.getTransferReport(req.user, req.query),
);

export const stockController = {
  getTransferReport,
  getStockManagement,
  createStockEntry,
  getStockReport,
  getIgtList,
  createIgt,
  updateIgtStatus,
  acceptIgt,
  rejectIgt,
  getOwnPointDistribution,
  createOwnPointEntry,
  transferOwnPoint,
};
