import { Role } from "@prisma/client";
import { NextFunction, Request, Response, Router } from "express";
import multer from "multer";
import { AppError } from "../../shared/errors/app-error";
import { checkAuth } from "../../shared/middlewares/checkAuth";
import { ALL_ROLES } from "../../shared/utils/scope";
import { outletController } from "./outlet.controller";
import { outletUploadController } from "./outlet-upload.controller";

const router = Router();

// Retailer/Outlet Excel upload — shudhu BM / CX Admin (ADMIN) / Super Admin
const outletUploaders = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.BUSINESS_MANAGER,
];
const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/\.(xlsx|xls|csv)$/i.test(file.originalname)) cb(null, true);
    else cb(new AppError(400, "Shudhu .xlsx/.xls/.csv file upload hobe."));
  },
}).single("file");
const excelFile = (req: Request, res: Response, next: NextFunction) =>
  uploadExcel(req, res, (error: unknown) => {
    if (error) {
      next(
        error instanceof AppError
          ? error
          : new AppError(400, "File upload hoyni (max 10MB Excel file din)."),
      );
      return;
    }
    next();
  });

router.get(
  "/upload/template",
  checkAuth(...outletUploaders),
  outletUploadController.downloadTemplate,
);
router.post(
  "/upload/preview",
  checkAuth(...outletUploaders),
  excelFile,
  outletUploadController.previewUpload,
);
router.post(
  "/upload/confirm",
  checkAuth(...outletUploaders),
  excelFile,
  outletUploadController.confirmUpload,
);

// Outlet / Retailer Management
router.get("/", checkAuth(...ALL_ROLES), outletController.getOutlets);
router.get("/export", checkAuth(...ALL_ROLES), outletController.exportOutlets);
router.get("/:id", checkAuth(...ALL_ROLES), outletController.getOutletById);

const outletWriters = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
  Role.TERRITORY_OFFICER,
  Role.AREA_MANAGER,
];
router.post("/", checkAuth(...outletWriters), outletController.createOutlet);
router.patch("/:id", checkAuth(...outletWriters), outletController.updateOutlet);

export const outletRoutes = router;
