import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { qcController } from "./qc.controller";

const router = Router();

// QC entry shudhu BM / CX Admin (ADMIN) / Super Admin / Computer Operator,
// view sob role (scope filter service e)
const qcWriters = [
  Role.BUSINESS_MANAGER,
  Role.ADMIN,
  Role.SUPER_ADMIN,
  Role.COMPUTER_OPERATOR,
];

router.get("/shipment-order", checkAuth(...ALL_ROLES), qcController.getShipmentOrderChecks);
router.post("/shipment-order", checkAuth(...qcWriters), qcController.upsertShipmentOrderCheck);
router.get("/data-entry", checkAuth(...ALL_ROLES), qcController.getDataEntries);
router.post("/data-entry", checkAuth(...qcWriters), qcController.upsertDataEntry);
router.get("/sales-stock", checkAuth(...ALL_ROLES), qcController.getSalesStock);
router.get("/summary", checkAuth(...ALL_ROLES), qcController.getSummary);

export const qcRoutes = router;
