import { Request, Response } from "express";
import status from "http-status";
import { AppError } from "../../shared/errors/app-error";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { outletUploadService } from "./outlet-upload.service";

const requireFile = (req: Request) => {
  const file = (req as Request & { file?: Express.Multer.File }).file;
  if (!file?.buffer?.length) {
    throw new AppError(
      status.BAD_REQUEST,
      "Excel file pathano hoyni (form field 'file').",
    );
  }
  return file;
};

const previewUpload = catchAsync(async (req: Request, res: Response) => {
  const file = requireFile(req);
  const result = await outletUploadService.previewUpload(
    req.user,
    file.buffer,
    file.originalname,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlet upload preview ready",
    data: result,
  });
});

const confirmUpload = catchAsync(async (req: Request, res: Response) => {
  const file = requireFile(req);
  const result = await outletUploadService.confirmUpload(
    req.user,
    file.buffer,
    file.originalname,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Outlet upload completed",
    data: result,
  });
});

const downloadTemplate = catchAsync(async (_req: Request, res: Response) => {
  const buffer = outletUploadService.getTemplate();
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="retailer-outlet-upload-template.xlsx"',
  );
  res.status(status.OK).send(buffer);
});

export const outletUploadController = {
  previewUpload,
  confirmUpload,
  downloadTemplate,
};
