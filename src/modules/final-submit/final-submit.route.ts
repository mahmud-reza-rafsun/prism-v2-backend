import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { finalSubmitController } from "./final-submit.controller";

const router = Router();

// Point user submit dibe, BM portal e dekhbe/approve korbe
const submitRoles = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
  Role.TERRITORY_OFFICER,
  Role.AREA_MANAGER,
  Role.FG_SUPERVISOR,
];
const approverRoles = [Role.BUSINESS_MANAGER, Role.SUPER_ADMIN, Role.ADMIN];

router.get("/", checkAuth(...ALL_ROLES), finalSubmitController.getFinalSubmits);
router.get("/:id", checkAuth(...ALL_ROLES), finalSubmitController.getFinalSubmitById);
router.post("/", checkAuth(...submitRoles), finalSubmitController.createFinalSubmit);
router.patch("/:id/approve", checkAuth(...approverRoles), finalSubmitController.approveFinalSubmit);
router.post("/:id/approve", checkAuth(...approverRoles), finalSubmitController.approveFinalSubmit);
router.patch("/:id/reject", checkAuth(...approverRoles), finalSubmitController.rejectFinalSubmit);
router.post("/:id/reject", checkAuth(...approverRoles), finalSubmitController.rejectFinalSubmit);
router.patch("/:id/status", checkAuth(...approverRoles), finalSubmitController.updateFinalSubmitStatus);
router.patch("/:id/complete", checkAuth(...approverRoles), finalSubmitController.completeFinalSubmit);

export const finalSubmitRoutes = router;
