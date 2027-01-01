import { Role } from "@prisma/client";

import { Router } from "express";
import { authController } from "./auth.controller";
import { checkAuth } from "../../shared/middlewares/checkAuth";

const router = Router()

router.post("/register", authController.registerUser)
router.post("/login", authController.loginUser)
// /me sob role er jonno khola (additive) — nijer profile sobai dekhbe
router.get("/me", checkAuth(
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.FINANCE_CONTROLLER,
  Role.ACCOUNTS_OFFICER,
  Role.REGIONAL_MANAGER,
  Role.REGIONAL_REPORTING_OFFICER,
  Role.FG_SUPERVISOR,
  Role.AREA_MANAGER,
  Role.TERRITORY_OFFICER,
  Role.BUSINESS_MANAGER,
  Role.COMPUTER_OPERATOR,
), authController.getMe)
router.post("/refresh-token", authController.getNewToken)
router.post("/change-password", checkAuth(Role.ADMIN), authController.changePassword)
router.post("/logout", checkAuth(Role.ADMIN), authController.logoutUser)
router.post("/verify-email", authController.verifyEmail)
router.post("/forget-password", authController.forgetPassword)
router.post("/reset-password", authController.resetPassword)
router.post("/resend-otp", authController.resendOTP);
router.get("/login/:provider", authController.socialLogin);
router.get("/:provider/success", authController.socialLoginSuccess);
router.get("/oauth/error", authController.handleOAuthError);
router.patch(
  "/profile",
  checkAuth(Role.ADMIN),
  authController.updateProfile,
);

export const authRoutes = router;
