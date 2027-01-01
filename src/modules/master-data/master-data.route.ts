import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { masterDataController } from "./master-data.controller";

const router = Router();

// Master data list — sob role dekhte parbe
router.get(["/segment", "/segments"], checkAuth(...ALL_ROLES), masterDataController.getSegments);
router.get(["/family", "/families"], checkAuth(...ALL_ROLES), masterDataController.getFamilies);
router.get(["/brand", "/brands"], checkAuth(...ALL_ROLES), masterDataController.getBrands);
router.get(["/stt-sku", "/stt-skus"], checkAuth(...ALL_ROLES), masterDataController.getSttSkus);
router.get(["/shipment-sku", "/shipment-skus"], checkAuth(...ALL_ROLES), masterDataController.getShipmentSkus);
router.get(["/stock-sku", "/stock-skus"], checkAuth(...ALL_ROLES), masterDataController.getStockSkus);
router.get(["/business-date", "/business-dates"], checkAuth(...ALL_ROLES), masterDataController.getBusinessDates);
router.get("/business-date/:id", checkAuth(...ALL_ROLES), masterDataController.getBusinessDateById);

// Business date create/close — admin + BM
const businessDateWriters = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.BUSINESS_MANAGER,
];
router.post(["/business-date", "/business-dates"], checkAuth(...businessDateWriters), masterDataController.createBusinessDate);
router.patch("/business-date/:id/close", checkAuth(...businessDateWriters), masterDataController.closeBusinessDate);
router.patch("/business-date/:id", checkAuth(...businessDateWriters), masterDataController.updateBusinessDate);

export const masterDataRoutes = router;
