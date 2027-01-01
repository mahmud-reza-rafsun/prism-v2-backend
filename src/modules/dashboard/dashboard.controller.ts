import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { dashboardService } from "./dashboard.service";

const getSummary = catchAsync(async (req: Request, res: Response) => {
  if (req.query.format === "csv") {
    const csv = await dashboardService.getSummaryCsv(req.user, req.query);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="dashboard-summary.csv"',
    );
    return res.status(status.OK).send(csv);
  }
  const result = await dashboardService.getSummary(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Dashboard summary fetched successfully",
    data: result,
  });
});

export const dashboardController = { getSummary };
