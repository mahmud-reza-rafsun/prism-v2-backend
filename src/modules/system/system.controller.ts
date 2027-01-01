import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { systemService } from "./system.service";

const getPermissions = catchAsync(async (req: Request, res: Response) => {
  const result = await systemService.getPermissions(req.user);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Permission matrix fetched successfully",
    data: result,
  });
});

const getAuditLogs = catchAsync(async (req: Request, res: Response) => {
  const result = await systemService.getAuditLogs(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Audit logs fetched successfully",
    data: result.data,
    meta: result.meta,
  });
});

const exportAuditLogs = catchAsync(async (req: Request, res: Response) => {
  const csv = await systemService.getAuditLogCsv(req.user, req.query);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="audit-log.csv"',
  );
  res.send(csv);
});

export const systemController = {
  getPermissions,
  getAuditLogs,
  exportAuditLogs,
};
