import { NextFunction, Request, Response } from "express";
import status from "http-status";
import { envVars } from "../../config/env";
import { AppError } from "../errors/app-error";
import { cookieUtils } from "../utils/cookie";
import { jwtUtils } from "../utils/jwt";
import { Role, UserStatus } from "@prisma/client";
import { prisma } from "../../database/prisma";

export const checkAuth = (...authRoles: Role[]) =>

  async (req: Request, res: Response, next: NextFunction) => {
    try {
      //Session Token Verification
      const sessionToken = cookieUtils.getCookie(
        req,
        "better-auth.session_token",
      );

      if (!sessionToken) {
        throw new Error("Unauthorized access! No session token provided.");
      }

      if (sessionToken) {
        const sessionExists = await prisma.session.findFirst({
          where: {
            token: sessionToken,
            expiresAt: {
              gt: new Date(),
            },
          },
          include: {
            user: true,
          },
        });



        if (sessionExists && sessionExists.user) {
          const user = sessionExists.user;
          const now = new Date();
          const expiresAt = new Date(sessionExists.expiresAt);
          const createdAt = new Date(sessionExists.createdAt);

          const sessionLifeTime = expiresAt.getTime() - createdAt.getTime();
          const timeRemaining = expiresAt.getTime() - now.getTime();
          const percentRemaining = (timeRemaining / sessionLifeTime) * 100;

          if (percentRemaining < 20) {
            res.setHeader("X-Session-Refresh", "true");
            res.setHeader("X-Session-Expires-At", expiresAt.toISOString());
            res.setHeader("X-Time-Remaining", timeRemaining.toString());

            console.log("Session Expiring Soon!!");
          }

          if (
            user.status === UserStatus.BLOCKED ||
            user.status === UserStatus.DELETED
          ) {
            throw new AppError(
              status.UNAUTHORIZED,
              "Unauthorized access! User is not active.",
            );
          }

          if (user.isDeleted) {
            throw new AppError(
              status.UNAUTHORIZED,
              "Unauthorized access! User is deleted.",
            );
          }

          if (authRoles.length > 0 && !authRoles.includes(user.role)) {


            throw new AppError(
              status.FORBIDDEN,
              "Forbidden access! You do not have permission to access this resource.",
            );
          }

          req.user = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            distributionHouseId: user.distributionHouseId as string,
            regionId: user.regionId as string,
            areaId: user.areaId as string,
            territoryId: user.territoryId as string,
            distributionPointId: user.distributionPointId as string,
          };
        }

        const accessToken = cookieUtils.getCookie(req, "accessToken");

        if (!accessToken) {
          throw new AppError(
            status.UNAUTHORIZED,
            "Unauthorized access! No access token provided.",
          );
        }
      }

      //Access Token Verification
      const accessToken = cookieUtils.getCookie(req, "accessToken");

      if (!accessToken) {
        throw new AppError(
          status.UNAUTHORIZED,
          "Unauthorized access! No access token provided.",
        );
      }

      const verifiedToken = jwtUtils.verifyToken(
        accessToken,
        envVars.ACCESS_TOKEN_SECRET,
      );

      if (!verifiedToken.success) {
        throw new AppError(
          status.UNAUTHORIZED,
          "Unauthorized access! Invalid access token.",
        );
      }

      if (
        authRoles.length > 0 &&
        !authRoles.includes(verifiedToken.data!.role)
      ) {
        throw new AppError(
          status.FORBIDDEN,
          "Forbidden access! You do not have permission to access this resource.",
        );
      }

      if (!req.user) {
        const tokenData = verifiedToken.data!;

        req.user = {
          id: String(tokenData.userId || tokenData.id || ""),
          name: String(tokenData.name || ""),
          email: String(tokenData.email || ""),
          role: (tokenData.role as Role) || Role.ADMIN,
          distributionHouseId: String(tokenData.distributionHouseId || ""),
          regionId: String(tokenData.regionId || ""),
          areaId: String(tokenData.areaId || ""),
          territoryId: String(tokenData.territoryId || ""),
          distributionPointId: String(tokenData.distributionPointId || ""),
        };

        // Token e scope field na thakle DB theke ene bosai (scope filter er jonno)
        if (
          req.user.id &&
          !req.user.areaId &&
          !req.user.territoryId &&
          !req.user.distributionPointId
        ) {
          const dbUser = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: {
              areaId: true,
              territoryId: true,
              distributionPointId: true,
              distributionHouseId: true,
              regionId: true,
            },
          });
          if (dbUser) {
            req.user.areaId = dbUser.areaId || "";
            req.user.territoryId = dbUser.territoryId || "";
            req.user.distributionPointId = dbUser.distributionPointId || "";
            req.user.distributionHouseId =
              req.user.distributionHouseId || dbUser.distributionHouseId || "";
            req.user.regionId = req.user.regionId || dbUser.regionId || "";
          }
        }
      }

      if (!req.user?.id) {
        throw new AppError(
          status.UNAUTHORIZED,
          "Unauthorized access! User information is missing in the token.",
        );
      }

      next();
    } catch (error: unknown) {
      next(error);
    }
  };
