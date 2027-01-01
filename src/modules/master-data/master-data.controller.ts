import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { masterDataService } from "./master-data.service";

const list = (message: string, fn: (req: Request) => Promise<unknown>) =>
  catchAsync(async (req: Request, res: Response) => {
    const result = await fn(req);
    sendResponse(res, {
      status: status.OK,
      success: true,
      message,
      data: result,
    });
  });

const getSegments = list("Segments fetched successfully", () =>
  masterDataService.getSegments(),
);
const getFamilies = list("Families fetched successfully", (req) =>
  masterDataService.getFamilies(req.query),
);
const getBrands = list("Brands fetched successfully", (req) =>
  masterDataService.getBrands(req.query),
);
const getSttSkus = list("STT SKUs fetched successfully", (req) =>
  masterDataService.getSttSkus(req.query),
);
const getShipmentSkus = list("Shipment SKUs fetched successfully", (req) =>
  masterDataService.getShipmentSkus(req.query),
);
const getStockSkus = list("Stock SKUs fetched successfully", (req) =>
  masterDataService.getStockSkus(req.query),
);
const getBusinessDates = list("Business dates fetched successfully", (req) =>
  masterDataService.getBusinessDates(req.query),
);
const getBusinessDateById = list("Business date fetched successfully", (req) =>
  masterDataService.getBusinessDateById(req.params.id as string),
);

const createBusinessDate = catchAsync(
  async (req: Request, res: Response) => {
    const result = await masterDataService.createBusinessDate(
      req.user,
      req.body,
    );
    sendResponse(res, {
      status: status.CREATED,
      success: true,
      message: "Business date created successfully",
      data: result,
    });
  },
);

const closeBusinessDate = catchAsync(async (req: Request, res: Response) => {
  const result = await masterDataService.closeBusinessDate(
    req.params.id as string,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Business date closed successfully",
    data: result,
  });
});

const updateBusinessDate = catchAsync(
  async (req: Request, res: Response) => {
    const result = await masterDataService.updateBusinessDate(
      req.params.id as string,
      req.body,
    );
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Business date updated successfully",
      data: result,
    });
  },
);

export const masterDataController = {
  getSegments,
  getFamilies,
  getBrands,
  getSttSkus,
  getShipmentSkus,
  getStockSkus,
  getBusinessDates,
  getBusinessDateById,
  createBusinessDate,
  closeBusinessDate,
  updateBusinessDate,
};
