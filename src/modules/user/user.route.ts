import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { userController } from "./user.controller";

const router = Router();

const adminReaders = [Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE];
const adminWriters = [Role.SUPER_ADMIN, Role.ADMIN];

router.get("/", checkAuth(...adminReaders), userController.getUsers);
router.get("/by-point/:pointId", checkAuth(...adminReaders), userController.getUsersByPoint);
router.get("/by-role/:role", checkAuth(...adminReaders), userController.getUsersByRole);
router.get("/:id", checkAuth(...adminReaders), userController.getUserById);
router.patch("/:id", checkAuth(...adminWriters), userController.updateUser);

export const userRoutes = router;
