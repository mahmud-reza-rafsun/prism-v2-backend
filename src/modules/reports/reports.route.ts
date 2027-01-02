import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { reportsController } from "./reports.controller";

const router = Router();

// Extra reports (SSS / route-wise / by-outlet / DS RRS) are not in the
// live BM portal, so BUSINESS_MANAGER cannot access them. Portal reports
// below stay open to all roles, with scope filtering in the service.
const extraReportViewers = ALL_ROLES.filter((r) => r !== Role.BUSINESS_MANAGER);
router.get("/sss", checkAuth(...extraReportViewers), reportsController.getSss);
router.get("/route-wise-stt", checkAuth(...extraReportViewers), reportsController.getRouteWiseStt);
router.get("/route-wise-memo", checkAuth(...extraReportViewers), reportsController.getRouteWiseMemo);
router.get("/by-outlet", checkAuth(...extraReportViewers), reportsController.getByOutlet);
router.get("/by-outlet-stt", checkAuth(...extraReportViewers), reportsController.getByOutletStt);
router.get("/by-outlet-memo", checkAuth(...extraReportViewers), reportsController.getByOutletMemo);
router.get(["/ds-rrs", "/dsrrs"], checkAuth(...extraReportViewers), reportsController.getDsRrs);

// ADS + STT report download (CSV)
router.get("/ads", checkAuth(...ALL_ROLES), reportsController.getAds);
router.get("/ads/download", checkAuth(...ALL_ROLES), reportsController.downloadAds);
router.get("/stt/download", checkAuth(...ALL_ROLES), reportsController.downloadStt);

// Portal report types
router.get("/sales-stock-details", checkAuth(...ALL_ROLES), reportsController.getSalesStockDetails);
router.get("/sales-stock-summary", checkAuth(...ALL_ROLES), reportsController.getSalesStockSummary);
router.get("/brand-wise-sales", checkAuth(...ALL_ROLES), reportsController.getBrandWiseSales);
router.get("/retailer-count", checkAuth(...ALL_ROLES), reportsController.getRetailerCount);
router.get("/stock-movement", checkAuth(...ALL_ROLES), reportsController.getStockMovement);
router.get("/sales-plan-vs-stt", checkAuth(...ALL_ROLES), reportsController.getSalesPlanVsStt);
router.get("/price-book", checkAuth(...ALL_ROLES), reportsController.getPriceBook);
router.get("/sales-trend", checkAuth(...ALL_ROLES), reportsController.getSalesTrend);
router.get("/closing-stock", checkAuth(...ALL_ROLES), reportsController.getClosingStock);
router.get("/data-entry-status", checkAuth(...ALL_ROLES), reportsController.getDataEntryStatus);
router.get("/shipment-details", checkAuth(...ALL_ROLES), reportsController.getShipmentDetails);
router.get("/shipment-summary", checkAuth(...ALL_ROLES), reportsController.getShipmentSummary);
router.get("/igt-details", checkAuth(...ALL_ROLES), reportsController.getIgtDetails);
router.get("/igt-summary", checkAuth(...ALL_ROLES), reportsController.getIgtSummary);
router.get("/qc-summary", checkAuth(...ALL_ROLES), reportsController.getQcSummary);

const dsRrsWriters = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
  Role.TERRITORY_OFFICER,
  Role.FG_SUPERVISOR,
];
router.post(["/ds-rrs", "/dsrrs"], checkAuth(...dsRrsWriters), reportsController.createDsRrs);

export const reportsRoutes = router;
