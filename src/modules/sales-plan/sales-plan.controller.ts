import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { salesPlanService } from "./sales-plan.service";

const getSalesPlans = catchAsync(async (req: Request, res: Response) => {
  const result = await salesPlanService.getSalesPlans(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Sales plans fetched successfully",
    data: result.data,
    meta: result.meta,
  });
});

const getSalesPlanById = catchAsync(async (req: Request, res: Response) => {
  const result = await salesPlanService.getSalesPlanById(
    req.user,
    req.params.id as string,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Sales plan fetched successfully",
    data: result,
  });
});

const createSalesPlan = catchAsync(async (req: Request, res: Response) => {
  const result = await salesPlanService.createSalesPlan(req.user, req.body);
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "Sales plan created successfully",
    data: result,
  });
});

const updateSalesPlan = catchAsync(async (req: Request, res: Response) => {
  const result = await salesPlanService.updateSalesPlan(
    req.user,
    req.params.id as string,
    req.body,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Sales plan updated successfully",
    data: result,
  });
});

const updateSalesPlanStatus = catchAsync(
  async (req: Request, res: Response) => {
    const result = await salesPlanService.updateSalesPlanStatus(
      req.user,
      req.params.id as string,
      req.body,
    );
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Sales plan status updated successfully",
      data: result,
    });
  },
);

const getSkuControls = catchAsync(async (req: Request, res: Response) => {
  const result = await salesPlanService.getSkuControls(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Sales plan SKU controls fetched successfully",
    data: result,
  });
});

const updateSkuControl = catchAsync(async (req: Request, res: Response) => {
  const result = await salesPlanService.updateSkuControl(req.user, req.body);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Sales plan SKU control updated successfully",
    data: result,
  });
});

export const salesPlanController = {
  getSkuControls,
  updateSkuControl,
  getSalesPlans,
  getSalesPlanById,
  createSalesPlan,
  updateSalesPlan,
  updateSalesPlanStatus,
};
