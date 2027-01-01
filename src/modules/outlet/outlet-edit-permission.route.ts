import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { outletEditPermissionController } from "./outlet-edit-permission.controller";
import { OUTLET_EDIT_DIRECT_ROLES } from "./outlet-edit-permission.service";

const router = Router();

// Outlet edit privilege route — /outlet-er niche, outletRoutes-er age mount
// hoy (routes/index.ts) jate /edit-permissions /:id hisebe dhora na pore.
// PATCH /:id ekhane ALL_ROLES: BM grant paowa jekono role edit korte parbe,
// permission na thakle service theke 403 asbe. BM/CX/Super sorasori parbe.
router.get(
  "/edit-permissions/me",
  checkAuth(...ALL_ROLES),
  outletEditPermissionController.getMyPermission,
);
router.get(
  "/edit-permissions",
  checkAuth(...OUTLET_EDIT_DIRECT_ROLES),
  outletEditPermissionController.listPermissions,
);
router.get(
  "/edit-permissions/users",
  checkAuth(...OUTLET_EDIT_DIRECT_ROLES),
  outletEditPermissionController.listGrantableUsers,
);
router.post(
  "/edit-permissions",
  checkAuth(...OUTLET_EDIT_DIRECT_ROLES),
  outletEditPermissionController.grantPermission,
);
router.delete(
  "/edit-permissions/:userId",
  checkAuth(...OUTLET_EDIT_DIRECT_ROLES),
  outletEditPermissionController.revokePermission,
);
router.patch(
  "/:id",
  checkAuth(...ALL_ROLES),
  outletEditPermissionController.updateOutlet,
);

export const outletEditPermissionRoutes = router;
