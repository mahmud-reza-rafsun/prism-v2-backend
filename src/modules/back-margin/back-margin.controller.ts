/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { backMarginService } from "./back-margin.service";

const getLetters = catchAsync(async (req: Request, res: Response) => {
  const result = await backMarginService.getLetters(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Back margin letters fetched successfully",
    data: result,
  });
});

const createLetter = catchAsync(async (req: Request, res: Response) => {
  const result = await backMarginService.createLetter(req.user, req.body);
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "Back margin letter uploaded successfully",
    data: result,
  });
});

// Default binary file download, ?format=json dile base64 JSON
const downloadLetter = catchAsync(async (req: Request, res: Response) => {
  const letter: any = await backMarginService.getLetterForDownload(
    req.user,
    req.params.id as string,
  );
  if (req.query.format === "json" || !letter.contentBase64) {
    return sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Back margin letter fetched successfully",
      data: {
        id: letter.id,
        title: letter.title,
        fileName: letter.fileName,
        mimeType: letter.mimeType,
        fileSize: letter.fileSize,
        fileUrl: letter.fileUrl,
        contentBase64: letter.contentBase64,
      },
    });
  }
  const buffer = Buffer.from(letter.contentBase64, "base64");
  res.setHeader("Content-Type", letter.mimeType || "application/octet-stream");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${String(letter.fileName).replace(/"/g, "")}"`,
  );
  res.setHeader("Content-Length", buffer.length);
  return res.status(status.OK).send(buffer);
});

const getTopSheet = catchAsync(async (req: Request, res: Response) => {
  const result = await backMarginService.getTopSheet(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Back margin top sheet fetched successfully",
    data: result,
  });
});

const getTopSheetPdf = catchAsync(async (req: Request, res: Response) => {
  const result = await backMarginService.getTopSheetPdf(req.user, req.query);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${result.fileName}"`,
  );
  res.setHeader("Content-Length", result.buffer.length);
  return res.status(status.OK).send(result.buffer);
});

export const backMarginController = {
  getLetters,
  createLetter,
  downloadLetter,
  getTopSheet,
  getTopSheetPdf,
};
