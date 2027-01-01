import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { userService } from "./user.service";

const getUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.getUsers(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Users fetched successfully",
    data: result.data,
    meta: result.meta,
  });
});

const getUserById = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.getUserById(req.params.id as string);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "User fetched successfully",
    data: result,
  });
});

const getUsersByPoint = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.getUsersByPoint(
    req.params.pointId as string,
    req.query,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Point users fetched successfully",
    data: result.data,
    meta: result.meta,
  });
});

const getUsersByRole = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.getUsersByRole(
    req.params.role as string,
    req.query,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Users fetched successfully",
    data: result.data,
    meta: result.meta,
  });
});

const updateUser = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.updateUser(
    req.user,
    req.params.id as string,
    req.body,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "User updated successfully",
    data: result,
  });
});

export const userController = {
  getUsers,
  getUserById,
  getUsersByPoint,
  getUsersByRole,
  updateUser,
};
