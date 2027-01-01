import { Role } from "@prisma/client";
import { Router } from "express";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { backMarginController } from "./back-margin.controller";

const router = Router();

// Letter upload shudhu Finance Controller / Accounts Officer / BM /
// CX Admin (ADMIN) / Super Admin, view/download/top-sheet sob role
// (scope filter service e)
const uploaders = [
  Role.FINANCE_CONTROLLER,
  Role.ACCOUNTS_OFFICER,
  Role.BUSINESS_MANAGER,
  Role.ADMIN,
  Role.SUPER_ADMIN,
];

router.get("/letters", checkAuth(...ALL_ROLES), backMarginController.getLetters);
router.post("/letters", checkAuth(...uploaders), backMarginController.createLetter);
router.get(
  "/letters/:id/download",
  checkAuth(...ALL_ROLES),
  backMarginController.downloadLetter,
);
router.get("/top-sheet", checkAuth(...ALL_ROLES), backMarginController.getTopSheet);
router.get(
  "/top-sheet/pdf",
  checkAuth(...ALL_ROLES),
  backMarginController.getTopSheetPdf,
);

export const backMarginRoutes = router;
