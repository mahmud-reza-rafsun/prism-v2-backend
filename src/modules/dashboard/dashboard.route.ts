import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { dashboardController } from "./dashboard.controller";

const router = Router();

router.get("/summary", checkAuth(...ALL_ROLES), dashboardController.getSummary);
router.get("/", checkAuth(...ALL_ROLES), dashboardController.getSummary);

export const dashboardRoutes = router;
