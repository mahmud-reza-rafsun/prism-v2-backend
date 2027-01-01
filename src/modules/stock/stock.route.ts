import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { stockController } from "./stock.controller";

const router = Router();

const stockWriters = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.FG_SUPERVISOR,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
  Role.TERRITORY_OFFICER,
  Role.AREA_MANAGER,
];

// Stock Management entry + report
router.get("/stock-management", checkAuth(...ALL_ROLES), stockController.getStockManagement);
router.post("/stock-management", checkAuth(...stockWriters), stockController.createStockEntry);
router.get("/report", checkAuth(...ALL_ROLES), stockController.getStockReport);
router.get("/transfer-report", checkAuth(...ALL_ROLES), stockController.getTransferReport);

// Add New IGT + accept/reject
router.get("/igt", checkAuth(...ALL_ROLES), stockController.getIgtList);
router.post("/igt", checkAuth(...stockWriters), stockController.createIgt);
router.patch("/igt/:id/status", checkAuth(...stockWriters), stockController.updateIgtStatus);
router.patch("/igt/:id/accept", checkAuth(...stockWriters), stockController.acceptIgt);
router.post("/igt/:id/accept", checkAuth(...stockWriters), stockController.acceptIgt);
router.patch("/igt/:id/reject", checkAuth(...stockWriters), stockController.rejectIgt);
router.post("/igt/:id/reject", checkAuth(...stockWriters), stockController.rejectIgt);

// Own Point Distribution + Point to Point + Point Opening Entry
router.get("/own-point", checkAuth(...ALL_ROLES), stockController.getOwnPointDistribution);
router.post("/own-point", checkAuth(...stockWriters), stockController.createOwnPointEntry);
router.post("/own-point/transfer", checkAuth(...stockWriters), stockController.transferOwnPoint);
router.post("/point-to-point", checkAuth(...stockWriters), stockController.transferOwnPoint);
router.post("/point-opening", checkAuth(...stockWriters), stockController.createOwnPointEntry);

export const stockRoutes = router;
