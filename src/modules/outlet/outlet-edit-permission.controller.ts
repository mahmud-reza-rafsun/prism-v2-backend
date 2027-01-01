import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { outletController } from "./outlet.controller";
import { outletEditPermissionService } from "./outlet-edit-permission.service";

// Outlet edit + privilege — BM grant korle onno user edit korte parbe.

const getMyPermission = catchAsync(async (req: Request, res: Response) => {
  const result = await outletEditPermissionService.getMyPermission(req.user);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlet edit permission fetched successfully",
    data: result,
  });
});

const listPermissions = catchAsync(async (req: Request, res: Response) => {
  const result = await outletEditPermissionService.listPermissions(
    req.user,
    req.query,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlet edit permissions fetched successfully",
    data: result,
  });
});

const listGrantableUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await outletEditPermissionService.listGrantableUsers(
    req.user,
    req.query,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Grantable users fetched successfully",
    data: result,
  });
});

const grantPermission = catchAsync(async (req: Request, res: Response) => {
  const result = await outletEditPermissionService.grantPermission(
    req.user,
    req.body,
  );
  sendResponse(res, {
    status: result.alreadyGranted ? status.OK : status.CREATED,
    success: true,
    message: result.alreadyGranted
      ? "Outlet edit permission already granted"
      : "Outlet edit permission granted successfully",
    data: result.permission,
  });
});

const revokePermission = catchAsync(async (req: Request, res: Response) => {
  const pointId =
    (req.query.pointId as string) ||
    (req.body?.pointId as string) ||
    null;
  const result = await outletEditPermissionService.revokePermission(
    req.user,
    req.params.userId as string,
    pointId,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlet edit permission revoked successfully",
    data: result,
  });
});

export const outletEditPermissionController = {
  getMyPermission,
  listPermissions,
  listGrantableUsers,
  grantPermission,
  revokePermission,
  // PATCH /outlet/:id — asol edit outlet.service-e, permission check soho
  updateOutlet: outletController.updateOutlet,
};
