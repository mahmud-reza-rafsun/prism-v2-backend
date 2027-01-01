import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { shipmentUnlockService } from "./shipment-unlock.service";

const requestUnlock = catchAsync(async (req: Request, res: Response) => {
  const result = await shipmentUnlockService.requestUnlock(
    req.user,
    req.params.id as string,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Shipment unlock requested successfully",
    data: result,
  });
});

const unlockShipment = catchAsync(async (req: Request, res: Response) => {
  const result = await shipmentUnlockService.unlockShipment(
    req.user,
    req.params.id as string,
    req.body || {},
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Shipment unlocked successfully",
    data: result,
  });
});

const getUnlockRequests = catchAsync(async (req: Request, res: Response) => {
  const result = await shipmentUnlockService.getUnlockRequests(req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Shipment unlock requests fetched successfully",
    data: result,
  });
});

export const shipmentUnlockController = {
  requestUnlock,
  unlockShipment,
  getUnlockRequests,
};
