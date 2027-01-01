import { Router } from "express";
import { shipmentOrderController } from "./shipment-order.controller";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { Role } from "@prisma/client";
import validateRequest from "../../shared/middlewares/validateRequest";
import { createOrderSchema } from "../../zod/shipment-order.validation";
import { shipmentUnlockController } from "./shipment-unlock.controller";
import { ALL_ROLES } from "../../shared/utils/scope";


const router = Router();

router.post('/create-shipment-orders/:distributionHouseId', validateRequest(createOrderSchema), checkAuth(Role.BUSINESS_MANAGER, Role.SUPER_ADMIN), shipmentOrderController.createShipmentOder);

router.get(
    "/all-orders/:distributionHouseId",
    checkAuth(Role.SUPER_ADMIN, Role.BUSINESS_MANAGER, Role.FG_SUPERVISOR),
    shipmentOrderController.getAllShipmentOrders
);

router.get(
    "/order-get/by-date/:distributionHouseId/:date",
    checkAuth(Role.SUPER_ADMIN, Role.FG_SUPERVISOR),
    shipmentOrderController.getShipmentOrdersByDate
);


// Shipment unlock — request sob role (scope check service e),
// unlock approve sudhu SUPER_ADMIN + ADMIN (CX Admin)
router.get(
    "/unlock-requests",
    checkAuth(Role.SUPER_ADMIN, Role.ADMIN),
    shipmentUnlockController.getUnlockRequests
);

router.post(
    "/:id/unlock-request",
    checkAuth(...ALL_ROLES),
    shipmentUnlockController.requestUnlock
);

router.post(
    "/:id/unlock",
    checkAuth(Role.SUPER_ADMIN, Role.ADMIN),
    shipmentUnlockController.unlockShipment
);

export const shipmentOrderRoutes = router;
