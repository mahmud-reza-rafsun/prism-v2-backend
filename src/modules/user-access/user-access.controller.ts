import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { userAccessService } from "./user-access.service";

const getReviews = catchAsync(async (req: Request, res: Response) => {
  const result = await userAccessService.getReviews(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "User access reviews fetched successfully",
    data: result,
    meta: result.meta,
  });
});

const reviewUser = catchAsync(async (req: Request, res: Response) => {
  const result = await userAccessService.reviewUser(
    req.user,
    req.params.userId as string,
    req.body,
  );
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "User access review saved successfully",
    data: result,
  });
});

export const userAccessController = { getReviews, reviewUser };
