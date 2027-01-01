import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { webEntryController } from "./web-entry.controller";

const router = Router();

// Web Entry sudhu Sales — finance/accounts entry dite parbe na
const salesRoles = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.REGIONAL_MANAGER,
  Role.REGIONAL_REPORTING_OFFICER,
  Role.FG_SUPERVISOR,
  Role.AREA_MANAGER,
  Role.TERRITORY_OFFICER,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
];

router.get("/outlets", checkAuth(...salesRoles), webEntryController.getOutletsByPoint);
router.get("/outlets/:pointId", checkAuth(...salesRoles), webEntryController.getOutletsByPoint);
router.post(["/sales", "/"], checkAuth(...salesRoles), webEntryController.createSalesEntry);
router.post("/sync", checkAuth(...salesRoles), webEntryController.syncData);
router.get("/route-status", checkAuth(...ALL_ROLES), webEntryController.getRouteStatus);
router.post("/route-final-submit", checkAuth(...salesRoles), webEntryController.routeFinalSubmit);
router.get("/summary", checkAuth(...ALL_ROLES), webEntryController.getSummary);

export const webEntryRoutes = router;
