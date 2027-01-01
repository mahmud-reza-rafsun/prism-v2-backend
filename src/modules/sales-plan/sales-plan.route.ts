import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { salesPlanController } from "./sales-plan.controller";

const router = Router();

const planWriters = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.REGIONAL_MANAGER,
  Role.AREA_MANAGER,
  Role.TERRITORY_OFFICER,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
];

router.get("/", checkAuth(...ALL_ROLES), salesPlanController.getSalesPlans);
router.get("/:id", checkAuth(...ALL_ROLES), salesPlanController.getSalesPlanById);
router.post("/", checkAuth(...planWriters), salesPlanController.createSalesPlan);
router.patch("/:id", checkAuth(...planWriters), salesPlanController.updateSalesPlan);
router.patch("/:id/status", checkAuth(...planWriters), salesPlanController.updateSalesPlanStatus);

export const salesPlanRoutes = router;
