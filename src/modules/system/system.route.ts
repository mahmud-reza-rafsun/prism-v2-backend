import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { AUDIT_VIEWERS } from "../../shared/utils/permissions";
import { ALL_ROLES } from "../../shared/utils/scope";
import { systemController } from "./system.controller";

const router = Router();

router.get("/permissions", checkAuth(...ALL_ROLES), systemController.getPermissions);
router.get("/audit-logs", checkAuth(...AUDIT_VIEWERS), systemController.getAuditLogs);
router.get("/audit-logs/export", checkAuth(...AUDIT_VIEWERS), systemController.exportAuditLogs);

export const systemRoutes = router;
