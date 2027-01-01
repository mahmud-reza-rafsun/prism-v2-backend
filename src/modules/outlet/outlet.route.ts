import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { outletController } from "./outlet.controller";

const router = Router();

// Outlet / Retailer Management
router.get("/", checkAuth(...ALL_ROLES), outletController.getOutlets);
router.get("/export", checkAuth(...ALL_ROLES), outletController.exportOutlets);
router.get("/:id", checkAuth(...ALL_ROLES), outletController.getOutletById);

const outletWriters = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
  Role.TERRITORY_OFFICER,
  Role.AREA_MANAGER,
];
router.post("/", checkAuth(...outletWriters), outletController.createOutlet);
router.patch("/:id", checkAuth(...outletWriters), outletController.updateOutlet);

export const outletRoutes = router;
