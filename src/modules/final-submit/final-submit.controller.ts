import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { finalSubmitService } from "./final-submit.service";

const getFinalSubmits = catchAsync(async (req: Request, res: Response) => {
  const result = await finalSubmitService.getFinalSubmits(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Final submits fetched successfully",
    data: result.data,
    meta: result.meta,
  });
});

const getFinalSubmitById = catchAsync(async (req: Request, res: Response) => {
  const result = await finalSubmitService.getFinalSubmitById(
    req.user,
    req.params.id as string,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Final submit fetched successfully",
    data: result,
  });
});

const createFinalSubmit = catchAsync(async (req: Request, res: Response) => {
  const result = await finalSubmitService.createFinalSubmit(req.user, req.body);
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "Final submit created successfully",
    data: result,
  });
});

const approveFinalSubmit = catchAsync(async (req: Request, res: Response) => {
  const result = await finalSubmitService.approveFinalSubmit(
    req.user,
    req.params.id as string,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Final submit approved successfully",
    data: result,
  });
});

const rejectFinalSubmit = catchAsync(async (req: Request, res: Response) => {
  const result = await finalSubmitService.rejectFinalSubmit(
    req.user,
    req.params.id as string,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Final submit rejected and returned to pending",
    data: result,
  });
});

const updateFinalSubmitStatus = catchAsync(
  async (req: Request, res: Response) => {
    const result = await finalSubmitService.updateFinalSubmitStatus(
      req.user,
      req.params.id as string,
      req.body,
    );
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Final submit status updated successfully",
      data: result,
    });
  },
);

const completeFinalSubmit = catchAsync(
  async (req: Request, res: Response) => {
    const result = await finalSubmitService.approveFinalSubmit(
      req.user,
      req.params.id as string,
    );
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Final submit completed successfully",
      data: result,
    });
  },
);

export const finalSubmitController = {
  getFinalSubmits,
  getFinalSubmitById,
  createFinalSubmit,
  approveFinalSubmit,
  rejectFinalSubmit,
  updateFinalSubmitStatus,
  completeFinalSubmit,
};
