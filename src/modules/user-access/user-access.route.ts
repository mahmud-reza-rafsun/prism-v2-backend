import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { userAccessController } from "./user-access.controller";

const router = Router();

// User Access Review dekha + review — shudhu SUPER_ADMIN /
// ADMIN (CX Admin) / HEAD_OF_TRADE
const reviewers = [Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE, Role.BUSINESS_MANAGER];

router.get("/reviews", checkAuth(...reviewers), userAccessController.getReviews);
router.post(
  "/reviews/:userId",
  checkAuth(...reviewers),
  userAccessController.reviewUser,
);

export const userAccessRoutes = router;
