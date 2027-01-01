import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { outletService } from "./outlet.service";

const getOutlets = catchAsync(async (req: Request, res: Response) => {
  const result = await outletService.getOutlets(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlets fetched successfully",
    data: result.data,
    meta: result.meta,
  });
});

const exportOutlets = catchAsync(async (req: Request, res: Response) => {
  const csv = await outletService.exportOutletsCsv(req.user, req.query);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=outlets.csv");
  res.status(status.OK).send(csv);
});

const getOutletById = catchAsync(async (req: Request, res: Response) => {
  const result = await outletService.getOutletById(
    req.user,
    req.params.id as string,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlet fetched successfully",
    data: result,
  });
});

const createOutlet = catchAsync(async (req: Request, res: Response) => {
  const result = await outletService.createOutlet(req.user, req.body);
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "Outlet created successfully",
    data: result,
  });
});

const updateOutlet = catchAsync(async (req: Request, res: Response) => {
  const result = await outletService.updateOutlet(
    req.user,
    req.params.id as string,
    req.body,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlet updated successfully",
    data: result,
  });
});

export const outletController = {
  getOutlets,
  exportOutlets,
  getOutletById,
  createOutlet,
  updateOutlet,
};
