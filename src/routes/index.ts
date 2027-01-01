import { Router } from "express";
import { authRoutes } from "../modules/auth/auth.route";
import { regionRoutes } from "../modules/region/region.route";
import { areaRoutes } from "../modules/area/area.route";
import { distributionRoutes } from "../modules/distribution/distribution.route";
import { territoryRoutes } from "../modules/territory/territory.route";
import { distributionPointRoutes } from "../modules/distributionPoint/distributionPoint.route";
import { outletRoutes } from "../modules/outlet/outlet.route";
import { shipmentOrderRoutes } from "../modules/shipment-order/shipment-order.route";
import { distributorPriceRoutes } from "../modules/distributorPrice/distributorPrice.route";
import { newShipmentRoutes } from "../modules/new-shipment/new-shipment.route";
import { shipmentDateRoute } from "../modules/shipmentDate/shipmentDate.route";
import { masterDataRoutes } from "../modules/master-data/master-data.route";
import { webEntryRoutes } from "../modules/web-entry/web-entry.route";
import { stockRoutes } from "../modules/stock/stock.route";
import { salesPlanRoutes } from "../modules/sales-plan/sales-plan.route";
import { finalSubmitRoutes } from "../modules/final-submit/final-submit.route";
import { reportsRoutes } from "../modules/reports/reports.route";
import { dashboardRoutes } from "../modules/dashboard/dashboard.route";
import { userRoutes } from "../modules/user/user.route";
import { systemRoutes } from "../modules/system/system.route";
import { qcRoutes } from "../modules/qc/qc.route";
import { backMarginRoutes } from "../modules/back-margin/back-margin.route";
import { userAccessRoutes } from "../modules/user-access/user-access.route";

const router = Router();

router.use("/auth", authRoutes);
router.use("/region", regionRoutes)
router.use("/area", areaRoutes);
router.use("/territory", territoryRoutes);
router.use("/distribution", distributionRoutes);
router.use("/distribution-point", distributionPointRoutes);
router.use("/create-outlet", outletRoutes);
router.use("/shipment", shipmentOrderRoutes);
router.use("/distributor-price", distributorPriceRoutes);
router.use("/new-shipment", newShipmentRoutes);
router.use("/shipment-date", shipmentDateRoute);


// Notun module gulo (additive — existing route bad deowa hoyni)
router.use("/master-data", masterDataRoutes);
router.use("/outlet", outletRoutes);
router.use("/web-entry", webEntryRoutes);
router.use("/stock", stockRoutes);
router.use("/sales-plan", salesPlanRoutes);
router.use("/final-submit", finalSubmitRoutes);
router.use("/reports", reportsRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/user", userRoutes);
router.use("/users", userRoutes);
router.use("/system", systemRoutes);
router.use("/qc", qcRoutes);
router.use("/back-margin", backMarginRoutes);
router.use("/user-access", userAccessRoutes);

export const apiRoutes = router;
