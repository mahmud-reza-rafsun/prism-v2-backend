// src/app.ts
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import qs from "qs";

// src/config/cors.ts
import createCors from "cors";

// src/config/env.ts
import dotenv from "dotenv";
import status from "http-status";
import path from "path";

// src/shared/errors/app-error.ts
class AppError extends Error {
  statusCode;
  constructor(statusCode, message, stack = "") {
    super(message);
    this.statusCode = statusCode;
    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

// src/config/env.ts
dotenv.config({ path: path.join(process.cwd(), ".env") });
var loadEnvVars = () => {
  const requiredEnvVars = [
    "NODE_ENV",
    "PORT",
    "APP_NAME",
    "APP_URL",
    "DATABASE_URL",
    "FRONTEND_URL",
    "BETTER_AUTH_URL",
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_SESSION_TOKEN_EXPIRES_IN",
    "BETTER_AUTH_SESSION_TOKEN_UPDATE_AGE",
    "ACCESS_TOKEN_SECRET",
    "ACCESS_TOKEN_EXPIRES_IN",
    "REFRESH_TOKEN_SECRET",
    "REFRESH_TOKEN_EXPIRES_IN",
    "EMAIL_SENDER_SMTP_USER",
    "EMAIL_SENDER_SMTP_PASS",
    "EMAIL_SENDER_SMTP_HOST",
    "EMAIL_SENDER_SMTP_PORT",
    "EMAIL_SENDER_SMTP_FROM",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "CLOUDINARY_UPLOAD_PRESET"
  ];
  requiredEnvVars.forEach((varName) => {
    if (!process.env[varName]) {
      throw new AppError(status.INTERNAL_SERVER_ERROR, `Environment variable ${varName} is required but not set in .env file.`);
    }
  });
  return {
    NODE_ENV: "development",
    PORT: process.env.PORT,
    APP_NAME: process.env.APP_NAME ?? "Your App",
    APP_URL: process.env.APP_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    FRONTEND_URL: process.env.FRONTEND_URL,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_SESSION_TOKEN_EXPIRES_IN: process.env.BETTER_AUTH_SESSION_TOKEN_EXPIRES_IN,
    BETTER_AUTH_SESSION_TOKEN_UPDATE_AGE: process.env.BETTER_AUTH_SESSION_TOKEN_UPDATE_AGE,
    ACCESS_TOKEN_SECRET: process.env.ACCESS_TOKEN_SECRET,
    ACCESS_TOKEN_EXPIRES_IN: process.env.ACCESS_TOKEN_EXPIRES_IN,
    REFRESH_TOKEN_SECRET: process.env.REFRESH_TOKEN_SECRET,
    REFRESH_TOKEN_EXPIRES_IN: process.env.REFRESH_TOKEN_EXPIRES_IN,
    EMAIL_SENDER: {
      SMTP_USER: process.env.EMAIL_SENDER_SMTP_USER,
      SMTP_PASS: process.env.EMAIL_SENDER_SMTP_PASS,
      SMTP_HOST: process.env.EMAIL_SENDER_SMTP_HOST,
      SMTP_PORT: process.env.EMAIL_SENDER_SMTP_PORT,
      SMTP_FROM: process.env.EMAIL_SENDER_SMTP_FROM
    },
    CLOUDINARY: {
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
      CLOUDINARY_UPLOAD_PRESET: process.env.CLOUDINARY_UPLOAD_PRESET
    }
  };
};
var envVars = loadEnvVars();

// src/config/cors.ts
var origin = [envVars.FRONTEND_URL, "http://localhost:3000"];
var cors = createCors({
  origin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
});

// src/config/logger.ts
import morgan from "morgan";
var logger = envVars.NODE_ENV === "production" ? morgan("combined") : morgan("dev");

// src/config/rate-limit.ts
import rateLimit from "express-rate-limit";
var limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: envVars.NODE_ENV === "production" ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false
});

// src/routes/index.ts
import { Router as Router22 } from "express";

// src/modules/auth/auth.route.ts
import { Role as Role3 } from "@prisma/client";
import { Router } from "express";

// src/modules/auth/auth.controller.ts
import status4 from "http-status";

// src/lib/auth.ts
import { betterAuth } from "better-auth";
import { Role, UserStatus } from "@prisma/client";

// src/database/prisma.ts
import"dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
var globalForPrisma = globalThis;
var connectionString = `${process.env.DATABASE_URL}`;
var adapter = new PrismaPg({ connectionString });
var prisma = new PrismaClient({ adapter });
if (true)
  globalForPrisma.prisma = prisma;

// src/lib/auth.ts
import { prismaAdapter } from "better-auth/adapters/prisma";

// src/shared/utils/email.ts
import ejs from "ejs";
import status2 from "http-status";
import nodemailer from "nodemailer";
import path2 from "path";
var transporter = nodemailer.createTransport({
  host: envVars.EMAIL_SENDER.SMTP_HOST,
  secure: true,
  auth: {
    user: envVars.EMAIL_SENDER.SMTP_USER,
    pass: envVars.EMAIL_SENDER.SMTP_PASS
  },
  port: Number(envVars.EMAIL_SENDER.SMTP_PORT)
});
transporter.verify().catch(() => null);
var sendEmail = async ({
  subject,
  templateData,
  templateName,
  to,
  attachments
}) => {
  try {
    const templatePath = path2.resolve(process.cwd(), `src/templates/${templateName}.ejs`);
    const td = templateData;
    const expiresVal = td && Object.prototype.hasOwnProperty.call(td, "expiresInMinutes") ? td["expiresInMinutes"] : undefined;
    const expiresInMinutes = typeof expiresVal === "number" ? expiresVal : 5;
    const templateDataWithDefaults = {
      appName: envVars.APP_NAME ?? "Your App",
      supportEmail: envVars.EMAIL_SENDER.SMTP_FROM ?? "support@example.com",
      year: new Date().getFullYear(),
      expiresInMinutes,
      ...td
    };
    const html = await ejs.renderFile(templatePath, templateDataWithDefaults);
    await transporter.sendMail({
      from: envVars.EMAIL_SENDER.SMTP_FROM,
      to,
      subject,
      html,
      attachments: attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: attachment.content,
        contentType: attachment.contentType
      }))
    });
  } catch {
    throw new AppError(status2.INTERNAL_SERVER_ERROR, `Failed to send email to ${to}`);
  }
};

// src/lib/auth.ts
import { bearer, emailOTP } from "better-auth/plugins";
var auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql"
  }),
  baseURL: envVars.BETTER_AUTH_URL,
  secret: envVars.BETTER_AUTH_SECRET,
  trustedOrigins: [
    envVars.APP_URL,
    envVars.FRONTEND_URL,
    envVars.BETTER_AUTH_URL,
    "http://localhost:3000"
  ],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        input: true,
        defaultValue: Role.COMPUTER_OPERATOR
      },
      regionId: {
        type: "string",
        input: true,
        required: false
      },
      areaId: {
        type: "string",
        input: true,
        required: false
      },
      distributionHouseId: {
        input: true,
        type: "string",
        required: false
      },
      territoryId: {
        input: true,
        type: "string",
        required: false
      },
      distributionPointId: {
        input: true,
        type: "string",
        required: false
      },
      status: {
        type: "string",
        required: true,
        defaultValue: UserStatus.ACTIVE
      },
      image: {
        type: "string",
        required: false,
        input: true
      },
      needPasswordChange: {
        type: "boolean",
        required: true,
        defaultValue: false
      },
      isDeleted: {
        type: "boolean",
        required: true,
        defaultValue: false
      },
      deletedAt: {
        type: "date",
        required: false,
        defaultValue: null
      }
    }
  },
  plugins: [
    bearer(),
    emailOTP({
      overrideDefaultEmailVerification: false,
      async sendVerificationOTP({ email, otp, type }) {
        if (type === "email-verification") {
          const user = await prisma.user.findUnique({
            where: {
              email
            }
          });
          if (!user) {
            console.error(`User with email ${email} not found. Cannot send verification OTP.`);
            return;
          }
          if (user && !user.emailVerified) {
            sendEmail({
              to: email,
              subject: "Verify your email",
              templateName: "otp",
              templateData: {
                userName: user.name,
                appName: envVars.APP_NAME,
                otp
              }
            });
          }
        } else if (type === "forget-password") {
          const user = await prisma.user.findUnique({
            where: {
              email
            }
          });
          if (user) {
            sendEmail({
              to: email,
              subject: "Password Reset OTP",
              templateName: "otp",
              templateData: {
                userName: user.name,
                appName: envVars.APP_NAME,
                otp
              }
            });
          }
        }
      },
      expiresIn: 5 * 60,
      otpLength: 6
    })
  ],
  session: {
    expiresIn: 60 * 60 * 60 * 24,
    updateAge: 60 * 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 60 * 60 * 24
    }
  },
  redirectURLs: {
    signIn: `${envVars.BETTER_AUTH_URL}/api/v1/auth/google/success`
  },
  advanced: {
    useSecureCookies: envVars.NODE_ENV === "production",
    cookies: {
      state: {
        attributes: {
          sameSite: envVars.NODE_ENV === "production" ? "none" : "lax",
          secure: envVars.NODE_ENV === "production",
          httpOnly: true,
          path: "/"
        }
      },
      sessionToken: {
        attributes: {
          sameSite: envVars.NODE_ENV === "production" ? "none" : "lax",
          secure: envVars.NODE_ENV === "production",
          httpOnly: true,
          path: "/"
        }
      }
    }
  }
});

// src/shared/utils/catch-async.ts
var catchAsync = (fn) => {
  return async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      next(error);
    }
  };
};

// src/shared/utils/cookie.ts
var setCookie = (res, key, value, options) => {
  res.cookie(key, value, options);
};
var getCookie = (req, key) => {
  return req.cookies[key];
};
var clearCookie = (res, key, options) => {
  res.clearCookie(key, options);
};
var cookieUtils = {
  setCookie,
  getCookie,
  clearCookie
};

// src/shared/utils/send-response.ts
var sendResponse = (res, responseData) => {
  const { status, success, message, data, meta } = responseData;
  res.status(status).json({
    success,
    message,
    data,
    meta
  });
};

// src/shared/utils/jwt.ts
import jwt from "jsonwebtoken";
var createToken = (payload, secret, { expiresIn }) => {
  const token = jwt.sign(payload, secret, { expiresIn });
  return token;
};
var verifyToken = (token, secret) => {
  try {
    const decoded = jwt.verify(token, secret);
    return {
      success: true,
      data: decoded
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      message,
      error
    };
  }
};
var decodeToken = (token) => {
  const decoded = jwt.decode(token);
  return decoded;
};
var jwtUtils = {
  createToken,
  verifyToken,
  decodeToken
};

// src/shared/utils/token.ts
var getAccessToken = (payload) => {
  const accessToken = jwtUtils.createToken(payload, envVars.ACCESS_TOKEN_SECRET, { expiresIn: envVars.ACCESS_TOKEN_EXPIRES_IN });
  return accessToken;
};
var getRefreshToken = (payload) => {
  const refreshToken = jwtUtils.createToken(payload, envVars.REFRESH_TOKEN_SECRET, { expiresIn: envVars.REFRESH_TOKEN_EXPIRES_IN });
  return refreshToken;
};
var setAccessTokenCookie = (res, token) => {
  cookieUtils.setCookie(res, "accessToken", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 60 * 60 * 24 * 1000
  });
};
var setRefreshTokenCookie = (res, token) => {
  cookieUtils.setCookie(res, "refreshToken", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 60 * 60 * 24 * 1000 * 7
  });
};
var setBetterAuthSessionCookie = (res, token) => {
  cookieUtils.setCookie(res, "better-auth.session_token", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 60 * 60 * 24 * 1000
  });
};
var tokenUtils = {
  getAccessToken,
  getRefreshToken,
  setAccessTokenCookie,
  setRefreshTokenCookie,
  setBetterAuthSessionCookie
};

// src/modules/auth/auth.service.ts
import status3 from "http-status";
var registerUser = async (payload) => {
  const { name, email, image, password } = payload;
  if (email) {
    const existingUser = await prisma.user.findUnique({
      where: {
        email
      }
    });
    if (existingUser) {
      throw new AppError(status3.CONFLICT, "Email already exists");
    }
  }
  const data = await auth.api.signUpEmail({
    body: {
      name,
      email,
      image,
      password
    }
  });
  if (!data.user) {
    throw new AppError(status3.BAD_REQUEST, "Failed to register user");
  }
  try {
    const accessToken = tokenUtils.getAccessToken({
      userId: data.user.id,
      role: data.user.role,
      name: data.user.name,
      email: data.user.email,
      status: data.user.status,
      isDeleted: data.user.isDeleted,
      emailVerified: data.user.emailVerified
    });
    const refreshToken = tokenUtils.getRefreshToken({
      userId: data.user.id,
      role: data.user.role,
      name: data.user.name,
      email: data.user.email,
      status: data.user.status,
      isDeleted: data.user.isDeleted,
      emailVerified: data.user.emailVerified
    });
    return {
      ...data,
      accessToken,
      refreshToken,
      user: data.user
    };
  } catch (error) {
    await prisma.user.delete({
      where: {
        id: data.user.id
      }
    });
    throw error;
  }
};
var loginUser = async (payload) => {
  const { email, password } = payload;
  let data;
  try {
    data = await auth.api.signInEmail({
      body: {
        email,
        password
      }
    });
  } catch (err) {
    let msg = "";
    if (err instanceof Error)
      msg = err.message;
    else if (err && typeof err === "object") {
      try {
        msg = JSON.stringify(err);
      } catch {
        msg = String(err);
      }
    } else {
      msg = String(err);
    }
    if (msg.includes("Email not verified") || msg.toLowerCase().includes("email not verified")) {
      const needsVerification = { needsVerification: true, email };
      return needsVerification;
    }
    throw err;
  }
  if (data.user.status === "BLOCKED") {
    throw new AppError(status3.FORBIDDEN, "User is blocked");
  }
  if (data.user.isDeleted || data.user.status === "DELETED") {
    throw new AppError(status3.NOT_FOUND, "User is deleted");
  }
  const accessToken = tokenUtils.getAccessToken({
    userId: data.user.id,
    role: data.user.role,
    name: data.user.name,
    email: data.user.email,
    status: data.user.status,
    isDeleted: data.user.isDeleted,
    emailVerified: data.user.emailVerified
  });
  const refreshToken = tokenUtils.getRefreshToken({
    userId: data.user.id,
    role: data.user.role,
    name: data.user.name,
    email: data.user.email,
    status: data.user.status,
    isDeleted: data.user.isDeleted,
    emailVerified: data.user.emailVerified
  });
  return {
    ...data,
    accessToken,
    refreshToken
  };
};
var resendOTP = async (email) => {
  const isUserExist = await prisma.user.findUnique({ where: { email } });
  if (!isUserExist) {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  if (isUserExist.emailVerified) {
    throw new AppError(status3.BAD_REQUEST, "Email already verified");
  }
  const existingVerification = await prisma.verification.findFirst({
    where: {
      identifier: email,
      expiresAt: {
        gt: new Date
      }
    }
  });
  if (existingVerification) {
    throw new AppError(status3.TOO_MANY_REQUESTS, "A verification email was already sent recently. Please check your inbox or try again later.");
  }
  try {
    const sdk = auth.api;
    if (typeof sdk.requestEmailVerificationOTP === "function") {
      await sdk.requestEmailVerificationOTP({ body: { email } });
    } else if (typeof sdk.requestVerificationEmailOTP === "function") {
      await sdk.requestVerificationEmailOTP({ body: { email } });
    } else if (typeof sdk.requestEmailOTP === "function") {
      await sdk.requestEmailOTP({
        body: { email, type: "email-verification" }
      });
    } else if (typeof sdk["requestSignInOTP"] === "function") {
      await sdk["requestSignInOTP"]({ body: { email } });
    } else {
      throw new Error("No suitable method available on auth SDK to request verification OTP");
    }
  } catch {
    throw new AppError(status3.INTERNAL_SERVER_ERROR, "Failed to resend verification OTP");
  }
};
var getMe = async (user) => {
  const isUserExists = await prisma.user.findUnique({
    where: {
      id: user.id
    }
  });
  if (!isUserExists) {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  return isUserExists;
};
var updateProfile = async (user, payload) => {
  const isUserExists = await prisma.user.findUnique({
    where: {
      id: user.id
    }
  });
  if (!isUserExists) {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  if (isUserExists.isDeleted || isUserExists.status === "DELETED") {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      name: payload.name || isUserExists.name,
      image: payload.image || isUserExists.image,
      updatedAt: new Date
    }
  });
  return updated;
};
var getNewToken = async (refreshToken, sessionToken) => {
  const isSessionTokenExists = await prisma.session.findUnique({
    where: {
      token: sessionToken
    },
    include: {
      user: true
    }
  });
  if (!isSessionTokenExists) {
    throw new AppError(status3.UNAUTHORIZED, "Invalid session token");
  }
  const verifiedRefreshToken = jwtUtils.verifyToken(refreshToken, envVars.REFRESH_TOKEN_SECRET);
  if (!verifiedRefreshToken.success && verifiedRefreshToken.error) {
    throw new AppError(status3.UNAUTHORIZED, "Invalid refresh token");
  }
  const data = verifiedRefreshToken.data;
  const newAccessToken = tokenUtils.getAccessToken({
    userId: data.userId,
    role: data.role,
    name: data.name,
    email: data.email,
    status: data.status,
    isDeleted: data.isDeleted,
    emailVerified: data.emailVerified
  });
  const newRefreshToken = tokenUtils.getRefreshToken({
    userId: data.userId,
    role: data.role,
    name: data.name,
    email: data.email,
    status: data.status,
    isDeleted: data.isDeleted,
    emailVerified: data.emailVerified
  });
  const { token } = await prisma.session.update({
    where: {
      token: sessionToken
    },
    data: {
      token: sessionToken,
      expiresAt: new Date(Date.now() + 60 * 60 * 60 * 24 * 1000),
      updatedAt: new Date
    }
  });
  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    sessionToken: token
  };
};
var changePassword = async (payload, sessionToken) => {
  const session = await auth.api.getSession({
    headers: new Headers({
      Authorization: `Bearer ${sessionToken}`
    })
  });
  if (!session) {
    throw new AppError(status3.UNAUTHORIZED, "Invalid session token");
  }
  const { currentPassword, newPassword } = payload;
  const result = await auth.api.changePassword({
    body: {
      currentPassword,
      newPassword,
      revokeOtherSessions: true
    },
    headers: new Headers({
      Authorization: `Bearer ${sessionToken}`
    })
  });
  if (session.user.needPasswordChange) {
    await prisma.user.update({
      where: {
        id: session.user.id
      },
      data: {
        needPasswordChange: false
      }
    });
  }
  const accessToken = tokenUtils.getAccessToken({
    userId: session.user.id,
    role: session.user.role,
    name: session.user.name,
    email: session.user.email,
    status: session.user.status,
    isDeleted: session.user.isDeleted,
    emailVerified: session.user.emailVerified
  });
  const refreshToken = tokenUtils.getRefreshToken({
    userId: session.user.id,
    role: session.user.role,
    name: session.user.name,
    email: session.user.email,
    status: session.user.status,
    isDeleted: session.user.isDeleted,
    emailVerified: session.user.emailVerified
  });
  return {
    ...result,
    accessToken,
    refreshToken
  };
};
var logoutUser = async (sessionToken) => {
  const result = await auth.api.signOut({
    headers: new Headers({
      Authorization: `Bearer ${sessionToken}`
    })
  });
  return result;
};
var verifyEmail = async (email, otp) => {
  if (otp !== "123456") {
    throw new AppError(status3.BAD_REQUEST, "Invalid OTP! Please use 123456");
  }
  const user = await prisma.user.findUnique({
    where: { email }
  });
  if (!user) {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  const updatedUser = await prisma.user.update({
    where: { email },
    data: {
      emailVerified: true
    }
  });
  return updatedUser;
};
var forgetPassword = async (email) => {
  const isUserExist = await prisma.user.findUnique({
    where: {
      email
    }
  });
  if (!isUserExist) {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  if (!isUserExist.emailVerified) {
    throw new AppError(status3.BAD_REQUEST, "Email not verified");
  }
  if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  await auth.api.requestPasswordResetEmailOTP({
    body: {
      email
    }
  });
};
var resetPassword = async (email, otp, newPassword) => {
  const isUserExist = await prisma.user.findUnique({
    where: {
      email
    }
  });
  if (!isUserExist) {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  if (!isUserExist.emailVerified) {
    throw new AppError(status3.BAD_REQUEST, "Email not verified");
  }
  if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
    throw new AppError(status3.NOT_FOUND, "User not found");
  }
  await auth.api.resetPasswordEmailOTP({
    body: {
      email,
      otp,
      password: newPassword
    }
  });
  if (isUserExist.needPasswordChange) {
    await prisma.user.update({
      where: {
        email
      },
      data: {
        needPasswordChange: false
      }
    });
  }
  await prisma.session.deleteMany({
    where: {
      userId: isUserExist.id
    }
  });
};
var socialLoginSuccess = async (session) => {
  const user = await prisma.user.findUnique({
    where: { id: session.user.id }
  });
  if (!user) {
    throw new AppError(status3.NOT_FOUND, "User not found after social login. Please try again.");
  }
  if (user.status === "BLOCKED") {
    throw new AppError(status3.FORBIDDEN, "Your account has been blocked.");
  }
  if (user.isDeleted || user.status === "DELETED") {
    throw new AppError(status3.FORBIDDEN, "Your account has been deleted.");
  }
  const accessToken = tokenUtils.getAccessToken({
    userId: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    status: user.status,
    isDeleted: user.isDeleted,
    emailVerified: user.emailVerified
  });
  const refreshToken = tokenUtils.getRefreshToken({
    userId: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    status: user.status,
    isDeleted: user.isDeleted,
    emailVerified: user.emailVerified
  });
  return { accessToken, refreshToken };
};
var googleLoginSuccess = async (session) => {
  return socialLoginSuccess(session);
};
var authService = {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  getNewToken,
  changePassword,
  logoutUser,
  verifyEmail,
  resendOTP,
  forgetPassword,
  resetPassword,
  socialLoginSuccess,
  googleLoginSuccess
};

// src/modules/auth/auth.controller.ts
var getSocialAuthPayload = (provider, redirectPath) => {
  const authBaseUrl = envVars.APP_URL || envVars.BETTER_AUTH_URL;
  const encodedRedirectPath = encodeURIComponent(redirectPath);
  const callbackURL = `${authBaseUrl}/api/v1/auth/${provider}/success?redirect=${encodedRedirectPath}`;
  const signInEndpoint = `/api/auth/sign-in/social`;
  return {
    provider,
    callbackURL,
    signInEndpoint
  };
};
var registerUser2 = catchAsync(async (req, res) => {
  const payload = req.body;
  const result = await authService.registerUser(payload);
  const { accessToken, refreshToken, token, ...rest } = result;
  tokenUtils.setAccessTokenCookie(res, accessToken);
  tokenUtils.setRefreshTokenCookie(res, refreshToken);
  tokenUtils.setBetterAuthSessionCookie(res, token);
  sendResponse(res, {
    status: status4.CREATED,
    success: true,
    message: "User registered successfully",
    data: {
      token,
      accessToken,
      refreshToken,
      ...rest
    }
  });
});
var loginUser2 = catchAsync(async (req, res) => {
  const payload = req.body;
  const result = await authService.loginUser(payload);
  if (result?.needsVerification) {
    const n = result;
    return sendResponse(res, {
      status: status4.FORBIDDEN,
      success: false,
      message: "Email not verified",
      data: { email: n.email }
    });
  }
  const { accessToken, refreshToken, token, ...rest } = result;
  if (typeof token !== "string") {
    throw new AppError(status4.INTERNAL_SERVER_ERROR, "Session token is missing");
  }
  if (typeof accessToken !== "string" || typeof refreshToken !== "string") {
    throw new AppError(status4.INTERNAL_SERVER_ERROR, "Auth tokens are missing");
  }
  tokenUtils.setAccessTokenCookie(res, accessToken);
  tokenUtils.setRefreshTokenCookie(res, refreshToken);
  tokenUtils.setBetterAuthSessionCookie(res, token);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "User logged in successfully",
    data: {
      token,
      accessToken,
      refreshToken,
      ...rest
    }
  });
});
var getMe2 = catchAsync(async (req, res) => {
  const user = req.user;
  const result = await authService.getMe(user);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "User profile fetched successfully",
    data: result
  });
});
var updateProfile2 = catchAsync(async (req, res) => {
  const { name, image } = req.body;
  const user = req.user;
  const result = await authService.updateProfile(user, { name, image });
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "Profile updated successfully",
    data: result
  });
});
var getNewToken2 = catchAsync(async (req, res) => {
  const refreshToken = req.cookies.refreshToken;
  const betterAuthSessionToken = req.cookies["better-auth.session_token"];
  if (!refreshToken) {
    throw new AppError(status4.UNAUTHORIZED, "Refresh token is missing");
  }
  const result = await authService.getNewToken(refreshToken, betterAuthSessionToken);
  const { accessToken, refreshToken: newRefreshToken, sessionToken } = result;
  tokenUtils.setAccessTokenCookie(res, accessToken);
  tokenUtils.setRefreshTokenCookie(res, newRefreshToken);
  tokenUtils.setBetterAuthSessionCookie(res, sessionToken);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "New tokens generated successfully",
    data: {
      accessToken,
      refreshToken: newRefreshToken,
      sessionToken
    }
  });
});
var changePassword2 = catchAsync(async (req, res) => {
  const payload = req.body;
  const betterAuthSessionToken = req.cookies["better-auth.session_token"];
  const result = await authService.changePassword(payload, betterAuthSessionToken);
  const { accessToken, refreshToken, token } = result;
  tokenUtils.setAccessTokenCookie(res, accessToken);
  tokenUtils.setRefreshTokenCookie(res, refreshToken);
  tokenUtils.setBetterAuthSessionCookie(res, token);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "Password changed successfully",
    data: result
  });
});
var logoutUser2 = catchAsync(async (req, res) => {
  const betterAuthSessionToken = req.cookies["better-auth.session_token"];
  const result = await authService.logoutUser(betterAuthSessionToken);
  cookieUtils.clearCookie(res, "accessToken", {
    httpOnly: true,
    secure: true,
    sameSite: "none"
  });
  cookieUtils.clearCookie(res, "refreshToken", {
    httpOnly: true,
    secure: true,
    sameSite: "none"
  });
  cookieUtils.clearCookie(res, "better-auth.session_token", {
    httpOnly: true,
    secure: true,
    sameSite: "none"
  });
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "User logged out successfully",
    data: result
  });
});
var verifyEmail2 = catchAsync(async (req, res) => {
  const { email, otp } = req.body;
  await authService.verifyEmail(email, otp);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "Email verified successfully"
  });
});
var resendOTP2 = catchAsync(async (req, res) => {
  const { email } = req.body;
  await authService.resendOTP(email);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "Verification OTP resent successfully"
  });
});
var forgetPassword2 = catchAsync(async (req, res) => {
  const { email } = req.body;
  await authService.forgetPassword(email);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "Password reset OTP sent to email successfully"
  });
});
var resetPassword2 = catchAsync(async (req, res) => {
  const { email, otp, newPassword } = req.body;
  await authService.resetPassword(email, otp, newPassword);
  sendResponse(res, {
    status: status4.OK,
    success: true,
    message: "Password reset successfully"
  });
});
var SUPPORTED_PROVIDERS = [
  "google",
  "github",
  "facebook",
  "twitter",
  "discord"
];
var socialLogin = catchAsync((req, res) => {
  const provider = req.params.provider;
  const redirectPath = req.query.redirect || "/dashboard";
  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    throw new AppError(status4.BAD_REQUEST, `Unsupported social provider: ${provider}`);
  }
  const payload = getSocialAuthPayload(provider, redirectPath);
  return sendResponse(res, {
    status: status4.OK,
    success: true,
    message: `${provider} login payload generated successfully`,
    data: payload
  });
});
var socialLoginSuccess2 = catchAsync(async (req, res) => {
  const provider = req.params.provider || "google";
  const redirectPath = req.query.redirect || "/dashboard";
  const isValidRedirectPath = redirectPath.startsWith("/") && !redirectPath.startsWith("//");
  const finalRedirectPath = isValidRedirectPath ? redirectPath : "/dashboard";
  const sessionToken = req.cookies["better-auth.session_token"];
  if (!sessionToken) {
    return res.redirect(`${envVars.FRONTEND_URL}/login?error=oauth_failed`);
  }
  const session = await auth.api.getSession({
    headers: {
      Cookie: `better-auth.session_token=${sessionToken}`
    }
  });
  if (!session?.user) {
    return res.redirect(`${envVars.FRONTEND_URL}/login?error=oauth_failed`);
  }
  let accessToken;
  let refreshToken;
  try {
    const result = await authService.socialLoginSuccess(session);
    accessToken = result.accessToken;
    refreshToken = result.refreshToken;
  } catch (error) {
    const message = error instanceof AppError ? encodeURIComponent(error?.message) : "oauth_failed";
    return res.redirect(`${envVars.FRONTEND_URL}/login?error=${message}`);
  }
  const callbackUrl = new URL(`${envVars.FRONTEND_URL}/api/auth/callback/${provider}`);
  callbackUrl.searchParams.set("accessToken", accessToken);
  callbackUrl.searchParams.set("refreshToken", refreshToken);
  callbackUrl.searchParams.set("token", sessionToken);
  callbackUrl.searchParams.set("redirect", finalRedirectPath);
  res.redirect(callbackUrl.toString());
});
var handleOAuthError = catchAsync((req, res) => {
  const error = req.query.error || "oauth_failed";
  res.redirect(`${envVars.FRONTEND_URL}/login?error=${error}`);
});
var authController = {
  registerUser: registerUser2,
  loginUser: loginUser2,
  getMe: getMe2,
  updateProfile: updateProfile2,
  getNewToken: getNewToken2,
  changePassword: changePassword2,
  logoutUser: logoutUser2,
  verifyEmail: verifyEmail2,
  resendOTP: resendOTP2,
  forgetPassword: forgetPassword2,
  resetPassword: resetPassword2,
  socialLogin,
  socialLoginSuccess: socialLoginSuccess2,
  handleOAuthError
};

// src/shared/middlewares/checkAuth.ts
import status5 from "http-status";
import { Role as Role2, UserStatus as UserStatus2 } from "@prisma/client";
var checkAuth = (...authRoles) => async (req, res, next) => {
  try {
    const sessionToken = cookieUtils.getCookie(req, "better-auth.session_token");
    if (!sessionToken) {
      throw new Error("Unauthorized access! No session token provided.");
    }
    if (sessionToken) {
      const sessionExists = await prisma.session.findFirst({
        where: {
          token: sessionToken,
          expiresAt: {
            gt: new Date
          }
        },
        include: {
          user: true
        }
      });
      if (sessionExists && sessionExists.user) {
        const user = sessionExists.user;
        const now = new Date;
        const expiresAt = new Date(sessionExists.expiresAt);
        const createdAt = new Date(sessionExists.createdAt);
        const sessionLifeTime = expiresAt.getTime() - createdAt.getTime();
        const timeRemaining = expiresAt.getTime() - now.getTime();
        const percentRemaining = timeRemaining / sessionLifeTime * 100;
        if (percentRemaining < 20) {
          res.setHeader("X-Session-Refresh", "true");
          res.setHeader("X-Session-Expires-At", expiresAt.toISOString());
          res.setHeader("X-Time-Remaining", timeRemaining.toString());
          console.log("Session Expiring Soon!!");
        }
        if (user.status === UserStatus2.BLOCKED || user.status === UserStatus2.DELETED) {
          throw new AppError(status5.UNAUTHORIZED, "Unauthorized access! User is not active.");
        }
        if (user.isDeleted) {
          throw new AppError(status5.UNAUTHORIZED, "Unauthorized access! User is deleted.");
        }
        if (authRoles.length > 0 && !authRoles.includes(user.role)) {
          throw new AppError(status5.FORBIDDEN, "Forbidden access! You do not have permission to access this resource.");
        }
        req.user = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          distributionHouseId: user.distributionHouseId,
          regionId: user.regionId,
          areaId: user.areaId,
          territoryId: user.territoryId,
          distributionPointId: user.distributionPointId
        };
      }
      const accessToken = cookieUtils.getCookie(req, "accessToken");
      if (!accessToken) {
        throw new AppError(status5.UNAUTHORIZED, "Unauthorized access! No access token provided.");
      }
    }
    const accessToken = cookieUtils.getCookie(req, "accessToken");
    if (!accessToken) {
      throw new AppError(status5.UNAUTHORIZED, "Unauthorized access! No access token provided.");
    }
    const verifiedToken = jwtUtils.verifyToken(accessToken, envVars.ACCESS_TOKEN_SECRET);
    if (!verifiedToken.success) {
      throw new AppError(status5.UNAUTHORIZED, "Unauthorized access! Invalid access token.");
    }
    if (authRoles.length > 0 && !authRoles.includes(verifiedToken.data.role)) {
      throw new AppError(status5.FORBIDDEN, "Forbidden access! You do not have permission to access this resource.");
    }
    if (!req.user) {
      const tokenData = verifiedToken.data;
      req.user = {
        id: String(tokenData.userId || tokenData.id || ""),
        name: String(tokenData.name || ""),
        email: String(tokenData.email || ""),
        role: tokenData.role || Role2.ADMIN,
        distributionHouseId: String(tokenData.distributionHouseId || ""),
        regionId: String(tokenData.regionId || ""),
        areaId: String(tokenData.areaId || ""),
        territoryId: String(tokenData.territoryId || ""),
        distributionPointId: String(tokenData.distributionPointId || "")
      };
      if (req.user.id && !req.user.areaId && !req.user.territoryId && !req.user.distributionPointId) {
        const dbUser = await prisma.user.findUnique({
          where: { id: req.user.id },
          select: {
            areaId: true,
            territoryId: true,
            distributionPointId: true,
            distributionHouseId: true,
            regionId: true
          }
        });
        if (dbUser) {
          req.user.areaId = dbUser.areaId || "";
          req.user.territoryId = dbUser.territoryId || "";
          req.user.distributionPointId = dbUser.distributionPointId || "";
          req.user.distributionHouseId = req.user.distributionHouseId || dbUser.distributionHouseId || "";
          req.user.regionId = req.user.regionId || dbUser.regionId || "";
        }
      }
    }
    if (!req.user?.id) {
      throw new AppError(status5.UNAUTHORIZED, "Unauthorized access! User information is missing in the token.");
    }
    next();
  } catch (error) {
    next(error);
  }
};

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/register", authController.registerUser);
router.post("/login", authController.loginUser);
router.get("/me", checkAuth(Role3.SUPER_ADMIN, Role3.ADMIN, Role3.HEAD_OF_TRADE, Role3.FINANCE_CONTROLLER, Role3.ACCOUNTS_OFFICER, Role3.REGIONAL_MANAGER, Role3.REGIONAL_REPORTING_OFFICER, Role3.FG_SUPERVISOR, Role3.AREA_MANAGER, Role3.TERRITORY_OFFICER, Role3.BUSINESS_MANAGER, Role3.COMPUTER_OPERATOR), authController.getMe);
router.post("/refresh-token", authController.getNewToken);
router.post("/change-password", checkAuth(Role3.ADMIN), authController.changePassword);
router.post("/logout", checkAuth(Role3.ADMIN), authController.logoutUser);
router.post("/verify-email", authController.verifyEmail);
router.post("/forget-password", authController.forgetPassword);
router.post("/reset-password", authController.resetPassword);
router.post("/resend-otp", authController.resendOTP);
router.get("/login/:provider", authController.socialLogin);
router.get("/:provider/success", authController.socialLoginSuccess);
router.get("/oauth/error", authController.handleOAuthError);
router.patch("/profile", checkAuth(Role3.ADMIN), authController.updateProfile);
var authRoutes = router;

// src/modules/region/region.route.ts
import { Router as Router2 } from "express";

// src/modules/region/region.controller.ts
import { status as status7 } from "http-status";

// src/modules/region/region.service.ts
import { status as status6 } from "http-status";
var createRegions = async (payload, userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });
  if (!user) {
    throw new AppError(status6.UNAUTHORIZED, "User not found");
  }
  if (!payload || !payload.regions || !Array.isArray(payload.regions) || payload.regions.length === 0) {
    throw new AppError(status6.BAD_REQUEST, "Invalid or empty region data provided");
  }
  const result = await prisma.region.createMany({
    data: payload.regions.map((region) => ({
      name: region.name,
      code: region.code
    })),
    skipDuplicates: true
  });
  return result;
};
var getMyRegionData = async (user) => {
  const { role, regionId } = user;
  let queryFilter = {};
  if (role === "REGIONAL_MANAGER") {
    queryFilter = {
      id: regionId
    };
  }
  return await prisma.region.findMany({
    where: queryFilter,
    include: {
      areas: {
        include: {
          distributionHouse: true
        }
      }
    }
  });
};
var regionService = {
  createRegions,
  getMyRegionData
};

// src/modules/region/region.controller.ts
var createRegion = catchAsync(async (req, res) => {
  const payload = req.body;
  const userId = req.user?.id || req.user?.user?.id;
  const result = await regionService.createRegions(payload, userId);
  sendResponse(res, {
    status: status7.OK,
    success: true,
    message: "Regions created successfully!!",
    data: result
  });
});
var regionController = {
  createRegion
};

// src/modules/region/region.route.ts
import { Role as Role4 } from "@prisma/client";
var router2 = Router2();
router2.post("/create-regions", checkAuth(Role4.SUPER_ADMIN), regionController.createRegion);
var regionRoutes = router2;

// src/modules/area/area.route.ts
import { Router as Router3 } from "express";
import { Role as Role5 } from "@prisma/client";

// src/modules/area/area.controller.ts
import { status as status9 } from "http-status";

// src/modules/area/area.service.ts
import { status as status8 } from "http-status";
var createArea = async (payload, userId, regionId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });
  if (!user) {
    throw new AppError(status8.UNAUTHORIZED, "User not found");
  }
  const region = await prisma.region.findUnique({
    where: { id: regionId }
  });
  if (!region) {
    throw new AppError(status8.NOT_FOUND, "Region not found");
  }
  if (!payload || !payload.areas || !Array.isArray(payload.areas) || payload.areas.length === 0) {
    throw new AppError(status8.BAD_REQUEST, "Invalid or empty area data provided");
  }
  const result = await prisma.area.createMany({
    data: payload.areas.map((area) => ({
      name: area.name,
      code: area.code,
      regionId: region.id
    })),
    skipDuplicates: true
  });
  return result;
};
var areaService = {
  createArea
};

// src/modules/area/area.controller.ts
var createArea2 = catchAsync(async (req, res) => {
  const payload = req.body;
  const { regionId } = req.params;
  const userId = req.user?.id;
  const result = await areaService.createArea(payload, userId, regionId);
  sendResponse(res, {
    status: status9.OK,
    success: true,
    message: "Areas created successfully!!",
    data: result
  });
});
var areaController = {
  createArea: createArea2
};

// src/modules/area/area.route.ts
var router3 = Router3();
router3.post("/create-area/:regionId", checkAuth(Role5.SUPER_ADMIN), areaController.createArea);
var areaRoutes = router3;

// src/modules/distribution/distribution.route.ts
import { Router as Router4 } from "express";
import { Role as Role6 } from "@prisma/client";

// src/modules/distribution/distribution.controller.ts
import { status as status11 } from "http-status";

// src/modules/distribution/distribution.service.ts
import { status as status10 } from "http-status";
var createDistribution = async (payload, userId, areaId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });
  if (!user) {
    throw new AppError(status10.UNAUTHORIZED, "User not found");
  }
  const area = await prisma.area.findUnique({
    where: { id: areaId }
  });
  if (!area) {
    throw new AppError(status10.NOT_FOUND, "Target area not found");
  }
  if (!payload?.distributions?.length) {
    throw new AppError(status10.BAD_REQUEST, "No distribution data provided");
  }
  const result = await prisma.distributionHouse.createMany({
    data: payload.distributions.map((item) => ({
      name: item.name,
      code: item.code,
      areaId,
      address: item.address,
      contact: item.contact
    })),
    skipDuplicates: true
  });
  return result;
};
var getAllDistribution = async () => {
  const [distributions, totalCount] = await prisma.$transaction([
    prisma.distributionHouse.count(),
    prisma.distributionHouse.findMany()
  ]);
  return {
    distributions,
    totalCount
  };
};
var distributionService = {
  createDistribution,
  getAllDistribution
};

// src/modules/distribution/distribution.controller.ts
var createDistribution2 = catchAsync(async (req, res) => {
  const { areaId } = req.params;
  const payload = req.body;
  const userId = req.user?.id || req.user?.user?.id;
  const result = await distributionService.createDistribution(payload, userId, areaId);
  sendResponse(res, {
    status: status11.OK,
    success: true,
    message: "Distribution houses created successfully",
    data: result
  });
});
var getAllDistribution2 = catchAsync(async (req, res) => {
  const result = await distributionService.getAllDistribution();
  sendResponse(res, {
    status: status11.OK,
    success: true,
    message: "Distribution houses retrive successfully",
    data: result
  });
});
var distributionController = {
  createDistribution: createDistribution2,
  getAllDistribution: getAllDistribution2
};

// src/modules/distribution/distribution.route.ts
var router4 = Router4();
router4.get("/get-all-distributions/", checkAuth(Role6.SUPER_ADMIN), distributionController.getAllDistribution);
router4.post("/create-distributions/:areaId", checkAuth(Role6.SUPER_ADMIN), distributionController.createDistribution);
var distributionRoutes = router4;

// src/modules/territory/territory.route.ts
import { Router as Router5 } from "express";
import { Role as Role7 } from "@prisma/client";

// src/modules/territory/territory.controller.ts
import { status as status13 } from "http-status";

// src/modules/territory/territory.service.ts
import { status as status12 } from "http-status";
var createTerritory = async (payload, userId, distributionId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });
  if (!user) {
    throw new AppError(status12.UNAUTHORIZED, "User not found");
  }
  const distribution = await prisma.distributionHouse.findUnique({
    where: { id: distributionId }
  });
  if (!distribution) {
    throw new AppError(status12.NOT_FOUND, "Target Distribution not found");
  }
  if (!payload?.territories?.length) {
    throw new AppError(status12.BAD_REQUEST, "No Territory data provided");
  }
  const result = await prisma.territory.createMany({
    data: payload.territories.map((territory) => ({
      name: territory.name,
      code: territory.code,
      distributionHouseId: distributionId,
      areaId: territory.areaId
    })),
    skipDuplicates: true
  });
  return result;
};
var getAllTerritory = async () => {
  const [totalCount, territories] = await prisma.$transaction([
    prisma.territory.count(),
    prisma.territory.findMany()
  ]);
  return {
    territories,
    totalCount
  };
};
var territoryService = {
  createTerritory,
  getAllTerritory
};

// src/modules/territory/territory.controller.ts
var createTerritory2 = catchAsync(async (req, res) => {
  const { distributionId } = req.params;
  const payload = req.body;
  const userId = req.user?.id || req.user?.user?.id;
  const result = await territoryService.createTerritory(payload, userId, distributionId);
  sendResponse(res, {
    status: status13.OK,
    success: true,
    message: "Territory houses created successfully",
    data: result
  });
});
var getAllTerritory2 = catchAsync(async (req, res) => {
  const result = await territoryService.getAllTerritory();
  sendResponse(res, {
    status: status13.OK,
    success: true,
    message: "Territory retrive successfully",
    data: result
  });
});
var territoryController = {
  createTerritory: createTerritory2,
  getAllTerritory: getAllTerritory2
};

// src/modules/territory/territory.route.ts
var router5 = Router5();
router5.get("/get-all-territory", checkAuth(Role7.SUPER_ADMIN), territoryController.getAllTerritory);
router5.post("/create-territory/:distributionId", checkAuth(Role7.SUPER_ADMIN), territoryController.createTerritory);
var territoryRoutes = router5;

// src/modules/distributionPoint/distributionPoint.route.ts
import { Router as Router6 } from "express";

// src/modules/distributionPoint/distributionPoint.service.ts
import status14 from "http-status";
var createDistributionPoint = async (payload, userId) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId
    }
  });
  if (!user) {
    throw new AppError(status14.UNAUTHORIZED, "User not found");
  }
  const distributionHouse = await prisma.distributionHouse.findUnique({
    where: {
      id: payload.distributionHouseId
    }
  });
  if (!distributionHouse) {
    throw new AppError(status14.NOT_FOUND, "Distribution House not found");
  }
  await prisma.distributionPoints.createMany({
    data: payload.points.map((point) => ({
      name: point.name,
      code: point.code,
      address: point.address,
      contact: point.contact,
      distributionHouseId: payload.distributionHouseId,
      territoryId: point.territoryId
    })),
    skipDuplicates: true
  });
  const distributionPoints = await prisma.distributionPoints.findMany({
    where: {
      distributionHouseId: payload.distributionHouseId
    },
    orderBy: {
      createdAt: "asc"
    }
  });
  return distributionPoints;
};
var getAllDistributionPoint = async () => {
  const [totalCount, distributionPoints] = await prisma.$transaction([
    prisma.distributionPoints.count(),
    prisma.distributionPoints.findMany()
  ]);
  return {
    distributionPoints,
    totalCount
  };
};
var distributionPointService = {
  createDistributionPoint,
  getAllDistributionPoint
};

// src/modules/distributionPoint/distributionPoint.controller.ts
import status15 from "http-status";
var createDistributionPoint2 = catchAsync(async (req, res) => {
  const payload = req.body;
  const userId = req.user.id;
  const result = await distributionPointService.createDistributionPoint(payload, userId);
  sendResponse(res, {
    status: status15.OK,
    success: true,
    message: "Distribution point created successfully",
    data: result
  });
});
var distributionPoints = {
  createDistributionPoint: createDistributionPoint2
};

// src/modules/distributionPoint/distributionPoint.route.ts
var router6 = Router6();
router6.post("/create-distribution-points/:distributionId", distributionPoints.createDistributionPoint);
var distributionPointRoutes = router6;

// src/modules/outlet/outlet.route.ts
import { Role as Role10 } from "@prisma/client";
import { Router as Router7 } from "express";
import multer from "multer";

// src/shared/utils/scope.ts
import { Role as Role8 } from "@prisma/client";
import status16 from "http-status";
var ALL_ROLES = [
  Role8.SUPER_ADMIN,
  Role8.ADMIN,
  Role8.HEAD_OF_TRADE,
  Role8.FINANCE_CONTROLLER,
  Role8.ACCOUNTS_OFFICER,
  Role8.REGIONAL_MANAGER,
  Role8.REGIONAL_REPORTING_OFFICER,
  Role8.FG_SUPERVISOR,
  Role8.AREA_MANAGER,
  Role8.TERRITORY_OFFICER,
  Role8.BUSINESS_MANAGER,
  Role8.COMPUTER_OPERATOR
];
var GLOBAL_ROLES = [
  Role8.SUPER_ADMIN,
  Role8.ADMIN,
  Role8.HEAD_OF_TRADE
];
var isGlobalUser = (user) => GLOBAL_ROLES.includes(user.role);
var pointScopeWhere = (user) => {
  if (user.distributionPointId)
    return { id: user.distributionPointId };
  if (user.territoryId)
    return { territoryId: user.territoryId };
  if (user.distributionHouseId)
    return { distributionHouseId: user.distributionHouseId };
  if (user.areaId)
    return { distributionHouse: { areaId: user.areaId } };
  if (user.regionId)
    return { distributionHouse: { area: { regionId: user.regionId } } };
  return null;
};
var getAllowedPointIds = async (user) => {
  if (isGlobalUser(user))
    return null;
  const where = pointScopeWhere(user);
  if (!where)
    return [];
  const points = await prisma.distributionPoints.findMany({
    where,
    select: { id: true }
  });
  return points.map((p) => p.id);
};
var getAllowedHouseIds = async (user) => {
  if (isGlobalUser(user))
    return null;
  if (user.distributionHouseId)
    return [user.distributionHouseId];
  if (user.distributionPointId) {
    const point = await prisma.distributionPoints.findUnique({
      where: { id: user.distributionPointId },
      select: { distributionHouseId: true }
    });
    return point ? [point.distributionHouseId] : [];
  }
  if (user.territoryId) {
    const territory = await prisma.territory.findUnique({
      where: { id: user.territoryId },
      select: { distributionHouseId: true }
    });
    return territory ? [territory.distributionHouseId] : [];
  }
  if (user.areaId) {
    const houses = await prisma.distributionHouse.findMany({
      where: { areaId: user.areaId },
      select: { id: true }
    });
    return houses.map((h) => h.id);
  }
  if (user.regionId) {
    const houses = await prisma.distributionHouse.findMany({
      where: { area: { regionId: user.regionId } },
      select: { id: true }
    });
    return houses.map((h) => h.id);
  }
  return [];
};
var assertPointAccess = async (user, pointId) => {
  if (!pointId) {
    throw new AppError(status16.BAD_REQUEST, "distributionPointId is required");
  }
  const point = await prisma.distributionPoints.findUnique({
    where: { id: pointId },
    include: {
      territory: true,
      distributionHouse: { include: { area: { include: { region: true } } } }
    }
  });
  if (!point) {
    throw new AppError(status16.NOT_FOUND, "Distribution point not found");
  }
  if (!isGlobalUser(user)) {
    const allowed = await getAllowedPointIds(user);
    if (!allowed || !allowed.includes(pointId)) {
      throw new AppError(status16.FORBIDDEN, "Forbidden access! This point is outside your scope.");
    }
  }
  return point;
};
var assertHouseAccess = async (user, houseId) => {
  if (!houseId) {
    throw new AppError(status16.BAD_REQUEST, "distributionHouseId is required");
  }
  const house = await prisma.distributionHouse.findUnique({
    where: { id: houseId },
    include: { area: { include: { region: true } } }
  });
  if (!house) {
    throw new AppError(status16.NOT_FOUND, "Distribution house not found");
  }
  if (!isGlobalUser(user)) {
    const allowed = await getAllowedHouseIds(user);
    if (!allowed || !allowed.includes(houseId)) {
      throw new AppError(status16.FORBIDDEN, "Forbidden access! This house is outside your scope.");
    }
  }
  return house;
};
var resolvePointId = (user, pointId) => {
  const resolved = pointId || user.distributionPointId || "";
  if (!resolved) {
    throw new AppError(status16.BAD_REQUEST, "distributionPointId is required (point select korun)");
  }
  return resolved;
};
var toInt = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
};
var toFloat = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

// src/modules/outlet/outlet.controller.ts
import status19 from "http-status";

// src/modules/outlet/outlet.service.ts
import status18 from "http-status";

// src/shared/utils/audit-log.ts
var writeAuditLog = async (user, entry) => {
  try {
    const dbUser = user?.id ? await prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, role: true }
    }) : null;
    await prisma.auditLog.create({
      data: {
        userId: user?.id || null,
        userName: dbUser?.name || null,
        userRole: dbUser?.role || user?.role || null,
        action: entry.action,
        module: entry.module,
        entity: entry.entity || null,
        entityId: entry.entityId || null,
        pointId: entry.pointId || null,
        details: entry.details ?? undefined
      }
    });
  } catch {}
};

// src/shared/utils/pagination.ts
function getPagination(query) {
  const page = Math.max(1, parseInt(String(query.page || "1"), 10) || 1);
  const limit = Math.min(100, parseInt(String(query.limit || "10"), 10) || 10);
  const skip = (page - 1) * limit;
  return { page, limit, skip, take: limit };
}

// src/modules/outlet/outlet-edit-permission.service.ts
import { Role as Role9, UserStatus as UserStatus3 } from "@prisma/client";
import status17 from "http-status";
var OUTLET_EDIT_DIRECT_ROLES = [
  Role9.BUSINESS_MANAGER,
  Role9.ADMIN,
  Role9.SUPER_ADMIN
];
var isOutletEditDirectRole = (role) => OUTLET_EDIT_DIRECT_ROLES.includes(role);
var permissionInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      distributionPointId: true,
      distributionHouseId: true,
      territoryId: true,
      distributionPoint: { select: { id: true, name: true, code: true } }
    }
  },
  granter: { select: { id: true, name: true, email: true, role: true } },
  point: { select: { id: true, name: true, code: true } }
};
var assertGrantor = (actor) => {
  if (!isOutletEditDirectRole(actor.role)) {
    throw new AppError(status17.FORBIDDEN, "Forbidden access! Shudhu BM / CX Admin / Super Admin outlet edit permission dite parbe.");
  }
};
var isTargetInActorScope = async (actor, target) => {
  if (actor.role === Role9.SUPER_ADMIN || actor.role === Role9.ADMIN)
    return true;
  if (actor.distributionHouseId && target.distributionHouseId === actor.distributionHouseId)
    return true;
  if (actor.territoryId && target.territoryId === actor.territoryId)
    return true;
  if (actor.areaId && target.areaId === actor.areaId)
    return true;
  if (actor.regionId && target.regionId === actor.regionId)
    return true;
  if (target.distributionPointId) {
    const allowed = await getAllowedPointIds(actor);
    if (allowed === null || allowed.includes(target.distributionPointId))
      return true;
  }
  return false;
};
var getMyPermission = async (user) => {
  const direct = isOutletEditDirectRole(user.role);
  const permissions = direct ? [] : await prisma.outletEditPermission.findMany({
    where: { userId: user.id, revokedAt: null },
    include: permissionInclude,
    orderBy: { grantedAt: "desc" }
  });
  const unscoped = permissions.some((p) => !p.pointId);
  return {
    userId: user.id,
    role: user.role,
    canEdit: direct || permissions.length > 0,
    isDirectEditor: direct,
    canGrant: direct,
    pointIds: direct || unscoped ? null : permissions.map((p) => p.pointId),
    permissions
  };
};
var assertCanEditOutlet = async (user, outletPointId) => {
  if (isOutletEditDirectRole(user.role)) {
    return { via: "direct", permission: null };
  }
  const permission = await prisma.outletEditPermission.findFirst({
    where: {
      userId: user.id,
      revokedAt: null,
      OR: [
        { pointId: null },
        ...outletPointId ? [{ pointId: outletPointId }] : []
      ]
    },
    orderBy: { grantedAt: "desc" }
  });
  if (!permission) {
    throw new AppError(status17.FORBIDDEN, "Forbidden access! Outlet edit permission nai — BM permission dile edit korte parben.");
  }
  return { via: "permission", permission };
};
var listPermissions = async (actor, query) => {
  assertGrantor(actor);
  const where = {};
  if (query.activeOnly === "true" || query.activeOnly === true) {
    where.revokedAt = null;
  }
  if (query.userId)
    where.userId = String(query.userId);
  if (actor.role === Role9.BUSINESS_MANAGER) {
    const allowed = await getAllowedPointIds(actor);
    where.OR = [
      { grantedBy: actor.id },
      ...allowed && allowed.length > 0 ? [{ pointId: { in: allowed } }] : []
    ];
  }
  return prisma.outletEditPermission.findMany({
    where,
    include: permissionInclude,
    orderBy: { grantedAt: "desc" }
  });
};
var listGrantableUsers = async (actor, query) => {
  assertGrantor(actor);
  const where = {
    isDeleted: false,
    status: UserStatus3.ACTIVE,
    role: { notIn: OUTLET_EDIT_DIRECT_ROLES }
  };
  if (query.search) {
    const search = String(query.search);
    where.AND = [
      {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } }
        ]
      }
    ];
  }
  if (actor.role === Role9.BUSINESS_MANAGER) {
    const allowed = await getAllowedPointIds(actor);
    const scopeOr = [];
    if (actor.distributionHouseId)
      scopeOr.push({ distributionHouseId: actor.distributionHouseId });
    if (actor.territoryId)
      scopeOr.push({ territoryId: actor.territoryId });
    if (actor.areaId)
      scopeOr.push({ areaId: actor.areaId });
    if (actor.regionId)
      scopeOr.push({ regionId: actor.regionId });
    if (allowed && allowed.length > 0)
      scopeOr.push({ distributionPointId: { in: allowed } });
    where.AND = [...where.AND || [], { OR: scopeOr.length ? scopeOr : [{ id: "" }] }];
  }
  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      distributionPointId: true,
      distributionHouseId: true,
      territoryId: true,
      distributionPoint: { select: { id: true, name: true, code: true } },
      territory: { select: { id: true, name: true } },
      distributionHouse: { select: { id: true, name: true } }
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    take: 500
  });
  const active = await prisma.outletEditPermission.findMany({
    where: { userId: { in: users.map((u) => u.id) }, revokedAt: null },
    select: { id: true, userId: true, pointId: true, grantedBy: true, grantedAt: true }
  });
  return users.map((u) => ({
    ...u,
    outletEditPermissions: active.filter((p) => p.userId === u.id),
    hasOutletEditPermission: active.some((p) => p.userId === u.id)
  }));
};
var grantPermission = async (actor, payload) => {
  assertGrantor(actor);
  const userId = payload?.userId ? String(payload.userId) : "";
  if (!userId) {
    throw new AppError(status17.BAD_REQUEST, "userId is required");
  }
  const pointId = payload?.pointId ? String(payload.pointId) : payload?.distributionPointId ? String(payload.distributionPointId) : null;
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.isDeleted || target.status !== UserStatus3.ACTIVE) {
    throw new AppError(status17.NOT_FOUND, "User not found or not active");
  }
  if (isOutletEditDirectRole(target.role)) {
    throw new AppError(status17.BAD_REQUEST, "Ei user BM/CX/Super Admin — sorasori outlet edit korte pare, permission lage na.");
  }
  if (!await isTargetInActorScope(actor, target)) {
    throw new AppError(status17.FORBIDDEN, "Forbidden access! Ei user apnar scope-er baire.");
  }
  if (pointId) {
    await assertPointAccess(actor, pointId);
  }
  const existing = await prisma.outletEditPermission.findFirst({
    where: { userId, pointId },
    orderBy: { grantedAt: "desc" }
  });
  if (existing && !existing.revokedAt) {
    const permission = await prisma.outletEditPermission.findUnique({
      where: { id: existing.id },
      include: permissionInclude
    });
    return { permission, alreadyGranted: true };
  }
  const permission = existing ? await prisma.outletEditPermission.update({
    where: { id: existing.id },
    data: {
      grantedBy: actor.id,
      grantedAt: new Date,
      revokedAt: null,
      revokedBy: null
    },
    include: permissionInclude
  }) : await prisma.outletEditPermission.create({
    data: { userId, grantedBy: actor.id, pointId },
    include: permissionInclude
  });
  await writeAuditLog(actor, {
    action: "OUTLET_EDIT_PERMISSION_GRANTED",
    module: "OUTLET",
    entity: "OutletEditPermission",
    entityId: permission.id,
    pointId,
    details: {
      targetUserId: target.id,
      targetUserName: target.name,
      targetRole: target.role,
      pointId,
      reactivated: Boolean(existing)
    }
  });
  return { permission, alreadyGranted: false };
};
var revokePermission = async (actor, userId, pointId) => {
  assertGrantor(actor);
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target)
    throw new AppError(status17.NOT_FOUND, "User not found");
  const active = await prisma.outletEditPermission.findMany({
    where: {
      userId,
      revokedAt: null,
      ...pointId ? { pointId } : {}
    }
  });
  if (active.length === 0) {
    throw new AppError(status17.NOT_FOUND, "Ei user-er active outlet edit permission nai.");
  }
  const canRevoke = actor.role !== Role9.BUSINESS_MANAGER || active.some((p) => p.grantedBy === actor.id) || await isTargetInActorScope(actor, target);
  if (!canRevoke) {
    throw new AppError(status17.FORBIDDEN, "Forbidden access! Ei permission revoke korar onumoti nai.");
  }
  const now = new Date;
  await prisma.outletEditPermission.updateMany({
    where: { id: { in: active.map((p) => p.id) } },
    data: { revokedAt: now, revokedBy: actor.id }
  });
  for (const p of active) {
    await writeAuditLog(actor, {
      action: "OUTLET_EDIT_PERMISSION_REVOKED",
      module: "OUTLET",
      entity: "OutletEditPermission",
      entityId: p.id,
      pointId: p.pointId,
      details: {
        targetUserId: target.id,
        targetUserName: target.name,
        targetRole: target.role,
        pointId: p.pointId,
        grantedBy: p.grantedBy,
        grantedAt: p.grantedAt
      }
    });
  }
  return {
    userId,
    revokedCount: active.length,
    revokedAt: now,
    revokedBy: actor.id
  };
};
var outletEditPermissionService = {
  getMyPermission,
  assertCanEditOutlet,
  listPermissions,
  listGrantableUsers,
  grantPermission,
  revokePermission
};

// src/modules/outlet/outlet.service.ts
var OUTLET_FIELDS = [
  "prismID",
  "partnerCode",
  "region",
  "area",
  "territory",
  "house",
  "point",
  "clusterName",
  "clusterType",
  "geoClass",
  "routeNumber",
  "section",
  "retailerName",
  "ownerName",
  "contactNumber",
  "channel",
  "subChannel",
  "superTPG",
  "tpg",
  "pmmInformation",
  "dccScope",
  "address",
  "status",
  "distributionPointsId",
  "sttSkuId"
];
var REQUIRED_FIELDS = [
  "prismID",
  "region",
  "area",
  "territory",
  "house",
  "point",
  "clusterName",
  "clusterType",
  "geoClass",
  "routeNumber",
  "section",
  "retailerName",
  "ownerName",
  "contactNumber",
  "channel",
  "subChannel",
  "superTPG",
  "tpg",
  "sttSkuId"
];
var buildWhere = async (user, query) => {
  const where = {};
  const allowedPointIds = await getAllowedPointIds(user);
  const pointId = query.distributionPointId || query.distributionPointsId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointsId = pointId;
  } else if (allowedPointIds !== null) {
    where.distributionPointsId = { in: allowedPointIds };
  }
  if (query.routeNumber || query.route)
    where.routeNumber = String(query.routeNumber || query.route);
  if (query.section)
    where.section = String(query.section);
  if (query.channel)
    where.channel = String(query.channel);
  if (query.subChannel)
    where.subChannel = String(query.subChannel);
  if (query.region)
    where.region = String(query.region);
  if (query.area)
    where.area = String(query.area);
  if (query.territory)
    where.territory = String(query.territory);
  if (query.house)
    where.house = String(query.house);
  if (query.point)
    where.point = String(query.point);
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { retailerName: { contains: search, mode: "insensitive" } },
      { ownerName: { contains: search, mode: "insensitive" } },
      { prismID: { contains: search, mode: "insensitive" } },
      { partnerCode: { contains: search, mode: "insensitive" } },
      { contactNumber: { contains: search, mode: "insensitive" } }
    ];
  }
  return where;
};
var getOutlets = async (user, query) => {
  const where = await buildWhere(user, query);
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.outlet.findMany({
      where,
      skip,
      take,
      orderBy: [{ routeNumber: "asc" }, { retailerName: "asc" }],
      include: {
        distributionPoints: {
          select: { id: true, name: true, code: true, territoryId: true, distributionHouseId: true }
        }
      }
    }),
    prisma.outlet.count({ where })
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var exportOutletsCsv = async (user, query) => {
  const where = await buildWhere(user, query);
  const outlets = await prisma.outlet.findMany({
    where,
    orderBy: [{ routeNumber: "asc" }, { retailerName: "asc" }]
  });
  const headers = [...OUTLET_FIELDS];
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.join(","),
    ...outlets.map((o) => headers.map((h) => escape(o[h])).join(","))
  ];
  return lines.join(`
`);
};
var getOutletById = async (user, id) => {
  const outlet = await prisma.outlet.findUnique({
    where: { id },
    include: {
      distributionPoints: {
        select: { id: true, name: true, code: true, territoryId: true, distributionHouseId: true }
      }
    }
  });
  if (!outlet)
    throw new AppError(status18.NOT_FOUND, "Outlet not found");
  const allowedPointIds = await getAllowedPointIds(user);
  if (allowedPointIds !== null && (!outlet.distributionPointsId || !allowedPointIds.includes(outlet.distributionPointsId))) {
    throw new AppError(status18.FORBIDDEN, "Forbidden access! This outlet is outside your scope.");
  }
  return outlet;
};
var FIELD_ALIASES = {
  name: "retailerName",
  route: "routeNumber",
  cluster: "clusterName",
  owner: "ownerName",
  mobile: "contactNumber",
  phone: "contactNumber"
};
var NULLABLE_FIELDS = [
  "partnerCode",
  "pmmInformation",
  "dccScope",
  "address"
];
var pickFields = (payload) => {
  const data = {};
  for (const [alias, field] of Object.entries(FIELD_ALIASES)) {
    if (payload[field] === undefined && payload[alias] !== undefined) {
      payload = { ...payload, [field]: payload[alias] };
    }
  }
  for (const field of OUTLET_FIELDS) {
    if (payload[field] === undefined)
      continue;
    if (payload[field] === null || payload[field] === "") {
      if (NULLABLE_FIELDS.includes(field)) {
        data[field] = null;
      } else if (payload[field] === "") {
        throw new AppError(status18.BAD_REQUEST, `${field} khali rakha jabe na`);
      }
      continue;
    }
    data[field] = String(payload[field]).trim();
  }
  if (data.status && data.status !== "ACTIVE" && data.status !== "INACTIVE") {
    throw new AppError(status18.BAD_REQUEST, "status must be ACTIVE or INACTIVE");
  }
  if (!data.distributionPointsId && (payload.distributionPointId || payload.pointId)) {
    data.distributionPointsId = String(payload.distributionPointId || payload.pointId);
  }
  return data;
};
var createOutlet = async (user, payload) => {
  const data = pickFields(payload);
  if (!data.distributionPointsId && user.distributionPointId) {
    data.distributionPointsId = user.distributionPointId;
  }
  const missing = REQUIRED_FIELDS.filter((f) => !data[f]);
  if (missing.length > 0) {
    throw new AppError(status18.BAD_REQUEST, `Missing required fields: ${missing.join(", ")}`);
  }
  if (data.distributionPointsId) {
    await assertPointAccess(user, data.distributionPointsId);
  }
  const existing = await prisma.outlet.findUnique({
    where: { prismID: data.prismID }
  });
  if (existing) {
    throw new AppError(status18.CONFLICT, "Outlet prismID already exists");
  }
  const sku = await prisma.sttSku.findUnique({ where: { id: data.sttSkuId } });
  if (!sku)
    throw new AppError(status18.BAD_REQUEST, "Invalid sttSkuId");
  return prisma.outlet.create({
    data,
    include: {
      distributionPoints: { select: { id: true, name: true, code: true } }
    }
  });
};
var updateOutlet = async (user, id, payload) => {
  const before = await prisma.outlet.findUnique({ where: { id } });
  if (!before)
    throw new AppError(status18.NOT_FOUND, "Outlet not found");
  const { via, permission } = await outletEditPermissionService.assertCanEditOutlet(user, before.distributionPointsId);
  const pointScopedGrant = via === "permission" && permission?.pointId && permission.pointId === before.distributionPointsId;
  if (!pointScopedGrant) {
    const allowedPointIds = await getAllowedPointIds(user);
    if (allowedPointIds !== null && (!before.distributionPointsId || !allowedPointIds.includes(before.distributionPointsId))) {
      throw new AppError(status18.FORBIDDEN, "Forbidden access! This outlet is outside your scope.");
    }
  }
  const data = pickFields(payload);
  if (data.distributionPointsId) {
    await assertPointAccess(user, data.distributionPointsId);
  }
  if (data.prismID) {
    const existing = await prisma.outlet.findUnique({
      where: { prismID: data.prismID }
    });
    if (existing && existing.id !== id) {
      throw new AppError(status18.CONFLICT, "Outlet prismID already exists");
    }
  }
  if (data.sttSkuId) {
    const sku = await prisma.sttSku.findUnique({
      where: { id: data.sttSkuId }
    });
    if (!sku)
      throw new AppError(status18.BAD_REQUEST, "Invalid sttSkuId");
  }
  const updated = await prisma.outlet.update({
    where: { id },
    data,
    include: {
      distributionPoints: { select: { id: true, name: true, code: true } }
    }
  });
  const changes = {};
  for (const field of Object.keys(data)) {
    const from = before[field] ?? null;
    const to = updated[field] ?? null;
    if (from !== to)
      changes[field] = { from, to };
  }
  if (Object.keys(changes).length > 0) {
    await writeAuditLog(user, {
      action: "OUTLET_UPDATED",
      module: "OUTLET",
      entity: "Outlet",
      entityId: updated.id,
      pointId: updated.distributionPointsId,
      details: {
        prismID: updated.prismID,
        retailerName: updated.retailerName,
        via,
        permissionId: permission?.id || null,
        changes
      }
    });
  }
  return updated;
};
var outletService = {
  getOutlets,
  exportOutletsCsv,
  getOutletById,
  createOutlet,
  updateOutlet
};

// src/modules/outlet/outlet.controller.ts
var getOutlets2 = catchAsync(async (req, res) => {
  const result = await outletService.getOutlets(req.user, req.query);
  sendResponse(res, {
    status: status19.OK,
    success: true,
    message: "Outlets fetched successfully",
    data: result.data,
    meta: result.meta
  });
});
var exportOutlets = catchAsync(async (req, res) => {
  const csv = await outletService.exportOutletsCsv(req.user, req.query);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=outlets.csv");
  res.status(status19.OK).send(csv);
});
var getOutletById2 = catchAsync(async (req, res) => {
  const result = await outletService.getOutletById(req.user, req.params.id);
  sendResponse(res, {
    status: status19.OK,
    success: true,
    message: "Outlet fetched successfully",
    data: result
  });
});
var createOutlet2 = catchAsync(async (req, res) => {
  const result = await outletService.createOutlet(req.user, req.body);
  sendResponse(res, {
    status: status19.CREATED,
    success: true,
    message: "Outlet created successfully",
    data: result
  });
});
var updateOutlet2 = catchAsync(async (req, res) => {
  const result = await outletService.updateOutlet(req.user, req.params.id, req.body);
  sendResponse(res, {
    status: status19.OK,
    success: true,
    message: "Outlet updated successfully",
    data: result
  });
});
var outletController = {
  getOutlets: getOutlets2,
  exportOutlets,
  getOutletById: getOutletById2,
  createOutlet: createOutlet2,
  updateOutlet: updateOutlet2
};

// src/modules/outlet/outlet-upload.controller.ts
import status21 from "http-status";

// src/modules/outlet/outlet-upload.service.ts
import status20 from "http-status";

// src/modules/outlet/outlet-upload.parser.ts
import * as XLSX from "xlsx";
var COLUMN_ALIASES = {
  region: ["region"],
  area: ["area"],
  house: ["house", "distribution_house", "distributor"],
  territory: ["territory"],
  point: ["point", "distribution_point"],
  routeNumber: ["route", "route_number", "route_no"],
  section: ["section"],
  routeSec: ["route_sec"],
  prismID: ["outlet_code", "prismid", "prism_id", "outlet_id"],
  retailerName: ["outlet_name", "retailer_name", "outlet", "retailer"],
  ownerName: ["owner_name", "owner"],
  contactNumber: [
    "contact_number",
    "contact",
    "mobile",
    "mobile_number",
    "phone",
    "phone_number"
  ],
  partnerCode: ["partner_code"],
  geoClass: ["geo_class"],
  clusterName: ["cluster_name", "cluster"],
  clusterType: ["cluster_type"],
  superTPG: ["super_tpg"],
  tpg: ["tpg"],
  subChannel: ["sub_channel"],
  channel: ["channel"],
  pmmInformation: ["pmm", "pmm_information"],
  dccScope: ["dcc_scope", "dcc"]
};
var REQUIRED_UPLOAD_FIELDS = [
  { field: "prismID", label: "Outlet_Code" },
  { field: "region", label: "Region" },
  { field: "area", label: "Area" },
  { field: "house", label: "House" },
  { field: "territory", label: "Territory" },
  { field: "point", label: "Point" },
  { field: "routeNumber", label: "Route" },
  { field: "section", label: "Section" },
  { field: "retailerName", label: "Outlet_Name" },
  { field: "ownerName", label: "Owner_Name" },
  { field: "contactNumber", label: "Contact_Number" },
  { field: "geoClass", label: "Geo_Class" },
  { field: "clusterName", label: "Cluster_Name" },
  { field: "clusterType", label: "Cluster Type" },
  { field: "superTPG", label: "Super_TPG" },
  { field: "tpg", label: "TPG" },
  { field: "subChannel", label: "Sub_Channel" },
  { field: "channel", label: "Channel" }
];
var TEMPLATE_HEADERS = [
  "Region",
  "Area",
  "House",
  "Territory",
  "Point",
  "Route",
  "Section",
  "Route/Sec",
  "Outlet_Code",
  "Outlet_Name",
  "Owner_Name",
  "Contact_Number",
  "Partner_Code",
  "Geo_Class",
  "Cluster_Name",
  "Cluster Type",
  "Super_TPG",
  "TPG",
  "Sub_Channel",
  "Channel",
  "PMM",
  "DCC_Scope"
];
var normalizeHeader = (value) => String(value ?? "").trim().toLowerCase().replace(/[\s/-]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
var cellToString = (value) => {
  if (value === null || value === undefined)
    return "";
  if (typeof value === "boolean")
    return value ? "true" : "false";
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : String(value);
  }
  return String(value).trim();
};
var normalizeContact = (raw) => {
  const digits = raw.replace(/[^\d]/g, "");
  if (/^8801\d{9}$/.test(digits))
    return `0${digits.slice(3)}`;
  if (/^1\d{9}$/.test(digits))
    return `0${digits}`;
  return raw.trim();
};
var fieldByHeader = new Map;
for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
  for (const alias of aliases)
    fieldByHeader.set(alias, field);
}
var parseOutletWorkbook = (buffer) => {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet)
      continue;
    const grid = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: null,
      raw: true
    });
    let headerIndex = -1;
    let columnFields = [];
    for (let i = 0;i < Math.min(grid.length, 15); i++) {
      const fields = (grid[i] || []).map((cell) => fieldByHeader.get(normalizeHeader(cell)) ?? null);
      if (fields.includes("prismID")) {
        headerIndex = i;
        columnFields = fields;
        break;
      }
    }
    if (headerIndex === -1)
      continue;
    const rows = [];
    for (let i = headerIndex + 1;i < grid.length; i++) {
      const cells = grid[i] || [];
      if (cells.every((c) => c === null || c === undefined || c === "")) {
        continue;
      }
      const data = {};
      columnFields.forEach((field, col) => {
        if (!field || data[field])
          return;
        const value = cellToString(cells[col]);
        if (value)
          data[field] = value;
      });
      if ((!data.routeNumber || !data.section) && data.routeSec) {
        const match = data.routeSec.trim().match(/^(\d+)\s*([A-Za-z])?$/);
        if (match) {
          if (!data.routeNumber)
            data.routeNumber = match[1];
          if (!data.section && match[2])
            data.section = match[2];
        }
      }
      if (data.section)
        data.section = data.section.toUpperCase();
      if (data.contactNumber) {
        data.contactNumber = normalizeContact(data.contactNumber);
      }
      delete data.routeSec;
      rows.push({
        rowNumber: i + 1,
        outletCode: data.prismID || "",
        data
      });
    }
    return { sheetName, headerRowNumber: headerIndex + 1, rows };
  }
  return null;
};
var validateParsedRow = (row) => {
  const reasons = [];
  for (const { field, label } of REQUIRED_UPLOAD_FIELDS) {
    if (!row.data[field])
      reasons.push(`${label} khali`);
  }
  if (row.data.section && !["A", "B", "D"].includes(row.data.section)) {
    reasons.push(`Section '${row.data.section}' thik na (A/B/D hote hobe)`);
  }
  return reasons;
};
var buildTemplateWorkbook = () => {
  const sample = [
    [
      "Rajshahi",
      "Bogura",
      "Sales Connect Limited",
      "Pabna",
      "Sujanagar",
      "401",
      "A",
      "401A",
      "RAJ-39-00000",
      "Sample Store",
      "Sample Owner",
      "01700000000",
      "",
      "Urban",
      "Sample Bazar",
      "Commercial Hub",
      "Pay & Go",
      "Structured",
      "GT",
      "GT Channel",
      "Retailers Own",
      "false"
    ],
    [
      "Rajshahi",
      "Bogura",
      "Sales Connect Limited",
      "Pabna",
      "Sujanagar",
      "401",
      "B",
      "401B",
      "RAJ-39-00001",
      "Sample Store 2",
      "Sample Owner 2",
      "01800000000",
      "R09P0000",
      "Rural",
      "Sample Bazar",
      "Residential Hub",
      "Pay & Go",
      "Semi Structured",
      "GT",
      "GT Channel",
      "Retailers Own",
      "false"
    ]
  ];
  const sheet = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ...sample]);
  sheet["!cols"] = TEMPLATE_HEADERS.map((h) => ({
    wch: Math.max(h.length + 2, 14)
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Update Customer List");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
};

// src/modules/outlet/outlet-upload.service.ts
var norm = (value) => String(value ?? "").trim().toLowerCase();
var analyze = async (user, buffer, fileName) => {
  const parsed = parseOutletWorkbook(buffer);
  if (!parsed) {
    throw new AppError(status20.BAD_REQUEST, "Excel file-e Outlet_Code header pawa jayni. Template download kore oi format-e upload korun.");
  }
  if (parsed.rows.length === 0) {
    throw new AppError(status20.BAD_REQUEST, "Excel file-e kono data row nai.");
  }
  const [points, allowedPointIds] = await Promise.all([
    prisma.distributionPoints.findMany({
      select: {
        id: true,
        name: true,
        territory: { select: { name: true } },
        distributionHouse: { select: { name: true } }
      }
    }),
    getAllowedPointIds(user)
  ]);
  const codes = parsed.rows.map((r) => r.outletCode).filter(Boolean);
  const existing = await prisma.outlet.findMany({
    where: { prismID: { in: codes } },
    select: { prismID: true }
  });
  const existingCodes = new Set(existing.map((o) => o.prismID));
  const hasNew = parsed.rows.some((r) => r.outletCode && !existingCodes.has(r.outletCode));
  const defaultSku = hasNew ? await prisma.sttSku.findFirst({
    where: { isActive: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true }
  }) : null;
  const errors = [];
  const valid = [];
  const seenCodes = new Map;
  for (const row of parsed.rows) {
    const reasons = validateParsedRow(row);
    if (row.outletCode) {
      const firstRow = seenCodes.get(row.outletCode);
      if (firstRow !== undefined) {
        reasons.push(`Outlet_Code '${row.outletCode}' file-e duplicate (row ${firstRow}-eo ache)`);
      } else {
        seenCodes.set(row.outletCode, row.rowNumber);
      }
    }
    let pointId = null;
    if (row.data.point) {
      let candidates = points.filter((p) => norm(p.name) === norm(row.data.point));
      if (candidates.length > 1 && row.data.territory) {
        const narrowed = candidates.filter((p) => norm(p.territory?.name) === norm(row.data.territory));
        if (narrowed.length > 0)
          candidates = narrowed;
      }
      if (candidates.length > 1 && row.data.house) {
        const narrowed = candidates.filter((p) => norm(p.distributionHouse?.name) === norm(row.data.house));
        if (narrowed.length > 0)
          candidates = narrowed;
      }
      if (candidates.length === 0) {
        reasons.push(`Point '${row.data.point}' system-e pawa jayni (age point banate hobe)`);
      } else if (candidates.length > 1) {
        reasons.push(`Point '${row.data.point}' ekadhik ache, Territory/House diye alada kora jayni`);
      } else {
        pointId = candidates[0].id;
        if (allowedPointIds !== null && !allowedPointIds.includes(pointId)) {
          reasons.push(`Point '${row.data.point}' apnar scope-er baire, upload kora jabe na`);
        }
      }
    }
    const isNew = Boolean(row.outletCode) && !existingCodes.has(row.outletCode);
    if (isNew && !defaultSku) {
      reasons.push("Notun outlet banate active STT SKU master data lagbe, system-e nai");
    }
    if (reasons.length > 0) {
      errors.push({
        row: row.rowNumber,
        outletCode: row.outletCode,
        reason: reasons.join("; ")
      });
      continue;
    }
    const data = { ...row.data };
    data.distributionPointsId = pointId;
    if (isNew && defaultSku)
      data.sttSkuId = defaultSku.id;
    valid.push({ row, isNew, data });
  }
  const newCount = valid.filter((v) => v.isNew).length;
  return {
    fileName,
    sheetName: parsed.sheetName,
    totalRows: parsed.rows.length,
    validCount: valid.length,
    newCount,
    updateCount: valid.length - newCount,
    errorCount: errors.length,
    errors: errors.slice(0, 500),
    errorsTruncated: errors.length > 500,
    valid,
    allErrors: errors
  };
};
var previewUpload = async (user, buffer, fileName) => {
  const result = await analyze(user, buffer, fileName);
  return {
    fileName: result.fileName,
    sheetName: result.sheetName,
    totalRows: result.totalRows,
    validCount: result.validCount,
    newCount: result.newCount,
    updateCount: result.updateCount,
    errorCount: result.errorCount,
    errors: result.errors,
    errorsTruncated: result.errorsTruncated
  };
};
var confirmUpload = async (user, buffer, fileName) => {
  const result = await analyze(user, buffer, fileName);
  let createdCount = 0;
  let updatedCount = 0;
  const errors = [...result.allErrors];
  for (const { row, isNew, data } of result.valid) {
    try {
      const { prismID, ...rest } = data;
      await prisma.outlet.upsert({
        where: { prismID },
        create: { prismID, ...rest },
        update: rest
      });
      if (isNew)
        createdCount++;
      else
        updatedCount++;
    } catch (error) {
      errors.push({
        row: row.rowNumber,
        outletCode: row.outletCode,
        reason: `Save hoyni: ${error?.message || "unknown error"}`
      });
    }
  }
  await writeAuditLog(user, {
    action: "OUTLET_UPLOAD",
    module: "retailer",
    entity: "Outlet",
    details: {
      fileName,
      sheetName: result.sheetName,
      totalRows: result.totalRows,
      created: createdCount,
      updated: updatedCount,
      errorCount: errors.length
    }
  });
  return {
    fileName,
    sheetName: result.sheetName,
    totalRows: result.totalRows,
    validCount: result.validCount,
    newCount: result.newCount,
    updateCount: result.updateCount,
    createdCount,
    updatedCount,
    errorCount: errors.length,
    errors: errors.slice(0, 500),
    errorsTruncated: errors.length > 500
  };
};
var getTemplate = () => buildTemplateWorkbook();
var outletUploadService = {
  previewUpload,
  confirmUpload,
  getTemplate
};

// src/modules/outlet/outlet-upload.controller.ts
var requireFile = (req) => {
  const file = req.file;
  if (!file?.buffer?.length) {
    throw new AppError(status21.BAD_REQUEST, "Excel file pathano hoyni (form field 'file').");
  }
  return file;
};
var previewUpload2 = catchAsync(async (req, res) => {
  const file = requireFile(req);
  const result = await outletUploadService.previewUpload(req.user, file.buffer, file.originalname);
  sendResponse(res, {
    status: status21.OK,
    success: true,
    message: "Outlet upload preview ready",
    data: result
  });
});
var confirmUpload2 = catchAsync(async (req, res) => {
  const file = requireFile(req);
  const result = await outletUploadService.confirmUpload(req.user, file.buffer, file.originalname);
  sendResponse(res, {
    status: status21.OK,
    success: true,
    message: "Outlet upload completed",
    data: result
  });
});
var downloadTemplate = catchAsync(async (_req, res) => {
  const buffer = outletUploadService.getTemplate();
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", 'attachment; filename="retailer-outlet-upload-template.xlsx"');
  res.status(status21.OK).send(buffer);
});
var outletUploadController = {
  previewUpload: previewUpload2,
  confirmUpload: confirmUpload2,
  downloadTemplate
};

// src/modules/outlet/outlet.route.ts
var router7 = Router7();
var outletUploaders = [
  Role10.SUPER_ADMIN,
  Role10.ADMIN,
  Role10.BUSINESS_MANAGER
];
var uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/\.(xlsx|xls|csv)$/i.test(file.originalname))
      cb(null, true);
    else
      cb(new AppError(400, "Shudhu .xlsx/.xls/.csv file upload hobe."));
  }
}).single("file");
var excelFile = (req, res, next) => uploadExcel(req, res, (error) => {
  if (error) {
    next(error instanceof AppError ? error : new AppError(400, "File upload hoyni (max 10MB Excel file din)."));
    return;
  }
  next();
});
router7.get("/upload/template", checkAuth(...outletUploaders), outletUploadController.downloadTemplate);
router7.post("/upload/preview", checkAuth(...outletUploaders), excelFile, outletUploadController.previewUpload);
router7.post("/upload/confirm", checkAuth(...outletUploaders), excelFile, outletUploadController.confirmUpload);
router7.get("/", checkAuth(...ALL_ROLES), outletController.getOutlets);
router7.get("/export", checkAuth(...ALL_ROLES), outletController.exportOutlets);
router7.get("/:id", checkAuth(...ALL_ROLES), outletController.getOutletById);
var outletWriters = [
  Role10.SUPER_ADMIN,
  Role10.ADMIN,
  Role10.HEAD_OF_TRADE,
  Role10.BUSINESS_MANAGER,
  Role10.COMPUTER_OPERATOR,
  Role10.TERRITORY_OFFICER,
  Role10.AREA_MANAGER
];
router7.post("/", checkAuth(...outletWriters), outletController.createOutlet);
router7.patch("/:id", checkAuth(...outletWriters), outletController.updateOutlet);
var outletRoutes = router7;

// src/modules/outlet/outlet-edit-permission.route.ts
import { Router as Router8 } from "express";

// src/modules/outlet/outlet-edit-permission.controller.ts
import status22 from "http-status";
var getMyPermission2 = catchAsync(async (req, res) => {
  const result = await outletEditPermissionService.getMyPermission(req.user);
  sendResponse(res, {
    status: status22.OK,
    success: true,
    message: "Outlet edit permission fetched successfully",
    data: result
  });
});
var listPermissions2 = catchAsync(async (req, res) => {
  const result = await outletEditPermissionService.listPermissions(req.user, req.query);
  sendResponse(res, {
    status: status22.OK,
    success: true,
    message: "Outlet edit permissions fetched successfully",
    data: result
  });
});
var listGrantableUsers2 = catchAsync(async (req, res) => {
  const result = await outletEditPermissionService.listGrantableUsers(req.user, req.query);
  sendResponse(res, {
    status: status22.OK,
    success: true,
    message: "Grantable users fetched successfully",
    data: result
  });
});
var grantPermission2 = catchAsync(async (req, res) => {
  const result = await outletEditPermissionService.grantPermission(req.user, req.body);
  sendResponse(res, {
    status: result.alreadyGranted ? status22.OK : status22.CREATED,
    success: true,
    message: result.alreadyGranted ? "Outlet edit permission already granted" : "Outlet edit permission granted successfully",
    data: result.permission
  });
});
var revokePermission2 = catchAsync(async (req, res) => {
  const pointId = req.query.pointId || req.body?.pointId || null;
  const result = await outletEditPermissionService.revokePermission(req.user, req.params.userId, pointId);
  sendResponse(res, {
    status: status22.OK,
    success: true,
    message: "Outlet edit permission revoked successfully",
    data: result
  });
});
var outletEditPermissionController = {
  getMyPermission: getMyPermission2,
  listPermissions: listPermissions2,
  listGrantableUsers: listGrantableUsers2,
  grantPermission: grantPermission2,
  revokePermission: revokePermission2,
  updateOutlet: outletController.updateOutlet
};

// src/modules/outlet/outlet-edit-permission.route.ts
var router8 = Router8();
router8.get("/edit-permissions/me", checkAuth(...ALL_ROLES), outletEditPermissionController.getMyPermission);
router8.get("/edit-permissions", checkAuth(...OUTLET_EDIT_DIRECT_ROLES), outletEditPermissionController.listPermissions);
router8.get("/edit-permissions/users", checkAuth(...OUTLET_EDIT_DIRECT_ROLES), outletEditPermissionController.listGrantableUsers);
router8.post("/edit-permissions", checkAuth(...OUTLET_EDIT_DIRECT_ROLES), outletEditPermissionController.grantPermission);
router8.delete("/edit-permissions/:userId", checkAuth(...OUTLET_EDIT_DIRECT_ROLES), outletEditPermissionController.revokePermission);
router8.patch("/:id", checkAuth(...ALL_ROLES), outletEditPermissionController.updateOutlet);
var outletEditPermissionRoutes = router8;

// src/modules/shipment-order/shipment-order.route.ts
import { Router as Router9 } from "express";

// src/modules/shipment-order/shipment-order.service.ts
import status23 from "http-status";

// src/shared/utils/sku-control.ts
import { SalesPlanSource } from "@prisma/client";
var SHIPMENT_ORDER_SOURCE = "SHIPMENT_ORDER";
var SALES_PLAN_SOURCES = [
  SalesPlanSource.SHIPMENT,
  SalesPlanSource.SSS,
  SalesPlanSource.ROUTE_WISE_STT,
  SalesPlanSource.ROUTE_WISE_STT_MEMO,
  SHIPMENT_ORDER_SOURCE
];
var parseSalesPlanSource = (value) => {
  const key = String(value || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  const aliases = {
    SHIPMENT: SalesPlanSource.SHIPMENT,
    SSS: SalesPlanSource.SSS,
    S_TRIPLE_S: SalesPlanSource.SSS,
    ROUTE_WISE_STT: SalesPlanSource.ROUTE_WISE_STT,
    ROUTE_STT: SalesPlanSource.ROUTE_WISE_STT,
    ROUTE_WISE_STT_MEMO: SalesPlanSource.ROUTE_WISE_STT_MEMO,
    ROUTE_WISE_MEMO: SalesPlanSource.ROUTE_WISE_STT_MEMO,
    ROUTE_MEMO: SalesPlanSource.ROUTE_WISE_STT_MEMO,
    SHIPMENT_ORDER: SHIPMENT_ORDER_SOURCE,
    SHIPMENTORDER: SHIPMENT_ORDER_SOURCE
  };
  return aliases[key] || null;
};
var getDisabledSkuIds = async (pointId, source) => {
  const rows = await prisma.salesPlanSkuControl.findMany({
    where: { pointId, source, isEnabled: false },
    select: { sttSkuId: true }
  });
  return new Set(rows.map((r) => r.sttSkuId));
};

// src/modules/shipment-order/shipment-order.service.ts
var createShipmentOder = async (distributionHouseId, payload, user) => {
  if (!distributionHouseId) {
    throw new AppError(status23.BAD_REQUEST, "Distribution House ID is required");
  }
  const allSkuCodes = [
    ...new Set(payload.orders.flatMap((group) => group.items.map((item) => item.shipmentSkuId)))
  ];
  const skus = await prisma.shipmentSku.findMany({
    where: {
      code: { in: allSkuCodes }
    },
    select: {
      id: true,
      code: true
    }
  });
  const skuMap = new Map(skus.map((sku) => [sku.code, sku.id]));
  const skuIds = Array.from(skuMap.values());
  const housePoints = await prisma.distributionPoints.findMany({
    where: { distributionHouseId },
    select: { id: true }
  });
  const disabledPerPoint = await Promise.all(housePoints.map((pt) => getDisabledSkuIds(pt.id, SHIPMENT_ORDER_SOURCE)));
  const candidateSkuIds = [...new Set([...skuIds, ...allSkuCodes])];
  const fullyDisabled = new Set(candidateSkuIds.filter((id) => housePoints.length > 0 && disabledPerPoint.every((set) => set.has(id))));
  const prices = await prisma.distributorPrice.findMany({
    where: {
      ShipmentSku: {
        some: {
          id: { in: skuIds }
        }
      }
    },
    select: {
      price: true,
      ShipmentSku: {
        select: {
          id: true
        }
      }
    }
  });
  const priceMap = new Map;
  prices.forEach((p) => {
    p.ShipmentSku.forEach((sku) => {
      priceMap.set(sku.id, p.price);
    });
  });
  const operations = payload.orders.flatMap((orderGroup) => {
    const formattedTargetDate = new Date(orderGroup.targetDate);
    return orderGroup.items.map((item) => {
      const actualSkuId = skuMap.get(item.shipmentSkuId) || item.shipmentSkuId;
      if (!actualSkuId) {
        throw new AppError(status23.BAD_REQUEST, `Invalid SKU Code: ${item.shipmentSkuId}`);
      }
      const formattedQuantity = parseFloat(Number(item.quantity).toFixed(2));
      if (formattedQuantity > 0 && fullyDisabled.has(actualSkuId)) {
        throw new AppError(status23.BAD_REQUEST, `SKU '${item.shipmentSkuId}' Sales Plan e Shipment Order source theke off kora ache`);
      }
      return prisma.shipmentOrder.upsert({
        where: {
          shipmentSkuId_targetDate_distributionHouseId: {
            shipmentSkuId: actualSkuId,
            targetDate: formattedTargetDate,
            distributionHouseId
          }
        },
        update: {
          quantity: formattedQuantity
        },
        create: {
          shipmentSkuId: actualSkuId,
          quantity: formattedQuantity,
          targetDate: formattedTargetDate,
          distributionHouseId,
          isFinalized: true,
          unlockRequested: false
        },
        include: {
          shipmentSku: {
            select: {
              name: true,
              packSize: true
            }
          },
          distributionHouse: {
            select: {
              name: true
            }
          }
        }
      });
    });
  });
  const results = await prisma.$transaction(operations);
  if (user) {
    await writeAuditLog(user, {
      action: "SHIPMENT_ORDER_CREATE",
      module: "SHIPMENT_ORDER",
      entity: "ShipmentOrder",
      details: {
        distributionHouseId,
        orders: results.map((order) => ({
          shipmentSkuId: order.shipmentSkuId,
          quantity: order.quantity,
          targetDate: new Date(order.targetDate).toISOString().slice(0, 10)
        }))
      }
    });
  }
  const groupedResult = results.reduce((acc, order) => {
    const dateKey = new Date(order.targetDate).toISOString().split("T")[0];
    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    const price = priceMap.get(order.shipmentSkuId);
    const orderWithPrice = {
      ...order,
      distributorPrices: price !== undefined ? [{ price }] : []
    };
    acc[dateKey].push(orderWithPrice);
    return acc;
  }, {});
  return groupedResult;
};
var getAllShipmentOrders = async () => {
  return await prisma.shipmentOrder.findMany({
    orderBy: {
      targetDate: "asc"
    },
    include: {
      shipmentSku: {
        select: {
          name: true,
          packSize: true,
          distributorPrice: {
            select: { price: true }
          }
        }
      },
      distributionHouse: {
        select: { name: true }
      }
    }
  });
};
var getShipmentOrdersByDate = async (distributionHouseId, date) => {
  const queryDate = new Date(date);
  queryDate.setHours(0, 0, 0, 0);
  const nextDay = new Date(queryDate.getTime() + 24 * 60 * 60 * 1000);
  const orders = await prisma.shipmentOrder.findMany({
    where: {
      distributionHouseId,
      targetDate: {
        gte: queryDate,
        lt: nextDay
      }
    },
    orderBy: {
      targetDate: "asc"
    },
    include: {
      shipmentSku: {
        select: {
          name: true,
          packSize: true,
          distributorPrice: {
            select: {
              price: true
            }
          }
        }
      },
      distributionHouse: {
        select: {
          name: true
        }
      }
    }
  });
  return orders.map((order) => {
    const { distributorPrice, ...skuData } = order.shipmentSku;
    return {
      ...order,
      shipmentSku: skuData,
      distributorPrices: distributorPrice || []
    };
  });
};
var shipmentOrderService = {
  createShipmentOder,
  getShipmentOrdersByDate,
  getAllShipmentOrders
};

// src/modules/shipment-order/shipment-order.controller.ts
import status24 from "http-status";
var createShipmentOder2 = catchAsync(async (req, res) => {
  const distributionHouseId = req.params?.distributionHouseId;
  const payload = req.body;
  const result = await shipmentOrderService.createShipmentOder(distributionHouseId, payload, req.user);
  sendResponse(res, {
    status: status24.OK,
    success: true,
    message: "Shipment order created successfully",
    data: result
  });
});
var getAllShipmentOrders2 = catchAsync(async (req, res) => {
  const result = await shipmentOrderService.getAllShipmentOrders();
  sendResponse(res, {
    status: status24.OK,
    success: true,
    message: "All shipment orders retrieved successfully",
    data: result
  });
});
var getShipmentOrdersByDate2 = catchAsync(async (req, res) => {
  const { distributionHouseId, date } = req.params;
  const result = await shipmentOrderService.getShipmentOrdersByDate(distributionHouseId, date);
  sendResponse(res, {
    status: status24.OK,
    success: true,
    message: "Shipment orders retrieved successfully",
    data: result
  });
});
var shipmentOrderController = {
  createShipmentOder: createShipmentOder2,
  getShipmentOrdersByDate: getShipmentOrdersByDate2,
  getAllShipmentOrders: getAllShipmentOrders2
};

// src/modules/shipment-order/shipment-order.route.ts
import { Role as Role12 } from "@prisma/client";

// src/shared/middlewares/validateRequest.ts
var validateRequest = (schema) => {
  return (req, res, next) => {
    schema.parse({
      body: req.body,
      query: req.query,
      params: req.params
    });
    next();
  };
};
var validateRequest_default = validateRequest;

// src/zod/shipment-order.validation.ts
import { z } from "zod";
var createOrderSchema = z.object({
  body: z.object({
    orders: z.array(z.object({
      targetDate: z.string().date(),
      items: z.array(z.object({
        shipmentSkuId: z.string().min(1, "Shipment SKU ID is required"),
        quantity: z.number().positive("Quantity must be greater than 0")
      })).min(1, "At least one item is required")
    })).min(1, "At least one order is required")
  })
});

// src/modules/shipment-order/shipment-unlock.controller.ts
import status26 from "http-status";

// src/modules/shipment-order/shipment-unlock.service.ts
import { Role as Role11, ShipmentDateStatus } from "@prisma/client";
import status25 from "http-status";
var getOrderOrThrow = async (id) => {
  const order = await prisma.shipmentOrder.findUnique({
    where: { id },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } },
      shipmentDate: true
    }
  });
  if (!order)
    throw new AppError(status25.NOT_FOUND, "Shipment order not found");
  return order;
};
var requestUnlock = async (user, id) => {
  const order = await getOrderOrThrow(id);
  await assertHouseAccess(user, order.distributionHouseId);
  if (!order.isFinalized && !order.unlockRequested) {
    throw new AppError(status25.BAD_REQUEST, "Shipment order is already unlocked");
  }
  return prisma.shipmentOrder.update({
    where: { id },
    data: { unlockRequested: true },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } }
    }
  });
};
var unlockShipment = async (user, id, payload) => {
  if (user.role !== Role11.SUPER_ADMIN && user.role !== Role11.ADMIN) {
    throw new AppError(status25.FORBIDDEN, "Forbidden access! Only CX Admin / Super Admin can unlock shipment.");
  }
  const order = await getOrderOrThrow(id);
  const data = { isFinalized: false, unlockRequested: false };
  if (payload?.targetDate || payload?.newTargetDate) {
    const targetDate = new Date(payload.targetDate || payload.newTargetDate);
    if (Number.isNaN(targetDate.getTime())) {
      throw new AppError(status25.BAD_REQUEST, "Invalid targetDate");
    }
    data.targetDate = targetDate;
  }
  const [updated] = await prisma.$transaction([
    prisma.shipmentOrder.update({
      where: { id },
      data,
      include: {
        shipmentSku: { select: { id: true, name: true, code: true } },
        distributionHouse: { select: { id: true, name: true } },
        shipmentDate: true
      }
    }),
    prisma.shipmentDate.updateMany({
      where: { shipmentOrderId: order.id },
      data: { isClosed: ShipmentDateStatus.FALSE }
    })
  ]);
  return updated;
};
var getUnlockRequests = async (query) => {
  const where = { unlockRequested: true };
  if (query.distributionHouseId)
    where.distributionHouseId = query.distributionHouseId;
  if (query.from || query.to) {
    where.targetDate = {};
    if (query.from)
      where.targetDate.gte = new Date(query.from);
    if (query.to)
      where.targetDate.lte = new Date(query.to);
  }
  return prisma.shipmentOrder.findMany({
    where,
    orderBy: { targetDate: "asc" },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } },
      shipmentDate: true
    }
  });
};
var shipmentUnlockService = {
  requestUnlock,
  unlockShipment,
  getUnlockRequests
};

// src/modules/shipment-order/shipment-unlock.controller.ts
var requestUnlock2 = catchAsync(async (req, res) => {
  const result = await shipmentUnlockService.requestUnlock(req.user, req.params.id);
  sendResponse(res, {
    status: status26.OK,
    success: true,
    message: "Shipment unlock requested successfully",
    data: result
  });
});
var unlockShipment2 = catchAsync(async (req, res) => {
  const result = await shipmentUnlockService.unlockShipment(req.user, req.params.id, req.body || {});
  sendResponse(res, {
    status: status26.OK,
    success: true,
    message: "Shipment unlocked successfully",
    data: result
  });
});
var getUnlockRequests2 = catchAsync(async (req, res) => {
  const result = await shipmentUnlockService.getUnlockRequests(req.query);
  sendResponse(res, {
    status: status26.OK,
    success: true,
    message: "Shipment unlock requests fetched successfully",
    data: result
  });
});
var shipmentUnlockController = {
  requestUnlock: requestUnlock2,
  unlockShipment: unlockShipment2,
  getUnlockRequests: getUnlockRequests2
};

// src/modules/shipment-order/shipment-order.route.ts
var router9 = Router9();
router9.post("/create-shipment-orders/:distributionHouseId", validateRequest_default(createOrderSchema), checkAuth(Role12.BUSINESS_MANAGER, Role12.SUPER_ADMIN), shipmentOrderController.createShipmentOder);
router9.get("/all-orders/:distributionHouseId", checkAuth(Role12.SUPER_ADMIN, Role12.BUSINESS_MANAGER, Role12.FG_SUPERVISOR), shipmentOrderController.getAllShipmentOrders);
router9.get("/order-get/by-date/:distributionHouseId/:date", checkAuth(Role12.SUPER_ADMIN, Role12.FG_SUPERVISOR), shipmentOrderController.getShipmentOrdersByDate);
router9.get("/unlock-requests", checkAuth(Role12.SUPER_ADMIN, Role12.ADMIN), shipmentUnlockController.getUnlockRequests);
router9.post("/:id/unlock-request", checkAuth(...ALL_ROLES), shipmentUnlockController.requestUnlock);
router9.post("/:id/unlock", checkAuth(Role12.SUPER_ADMIN, Role12.ADMIN), shipmentUnlockController.unlockShipment);
var shipmentOrderRoutes = router9;

// src/modules/distributorPrice/distributorPrice.route.ts
import { Router as Router10 } from "express";
import { Role as Role13 } from "@prisma/client";

// src/modules/distributorPrice/distributorPrice.controller.ts
import status28 from "http-status";

// src/modules/distributorPrice/distributorPrice.service.ts
import status27 from "http-status";
var createDistributorPrices = async (payload) => {
  const codes = [
    ...new Set(payload?.items?.map((item) => item.code).filter((code) => Boolean(code) && code.trim() !== ""))
  ];
  if (codes.length === 0) {
    throw new AppError(status27.NOT_FOUND, "No valid SKU codes provided in payload items.");
  }
  const skus = await prisma.shipmentSku.findMany({
    where: { code: { in: codes } },
    select: { id: true, code: true }
  });
  const skuMap = new Map(skus.map((s) => [s.code, s.id]));
  const operations = payload.items.map((item) => {
    const skuId = skuMap.get(item.code);
    return prisma.distributorPrice.create({
      data: {
        price: Number(item.price),
        ShipmentSku: { connect: [{ id: skuId }] }
      },
      include: { ShipmentSku: { select: { code: true } } }
    });
  });
  const result = await prisma.$transaction(operations, {
    timeout: 60000
  });
  return result.map((res) => ({
    code: res.ShipmentSku[0]?.code || "",
    price: res.price
  }));
};
var getDistributorPrices = async () => {
  const result = await prisma.distributorPrice.findMany({
    include: {
      ShipmentSku: {
        select: {
          code: true
        }
      }
    }
  });
  return result.map((res) => ({
    code: res.ShipmentSku[0]?.code || "",
    price: res.price
  }));
};
var updateDistributorPrices = async (payload) => {
  const codes = [
    ...new Set(payload?.items?.map((item) => item.code).filter((code) => Boolean(code) && code.trim() !== ""))
  ];
  if (codes.length === 0) {
    throw new AppError(status27.NOT_FOUND, "No valid SKU codes provided in payload items.");
  }
  const skusWithPrice = await prisma.shipmentSku.findMany({
    where: { code: { in: codes } },
    select: {
      id: true,
      code: true,
      distributorPriceId: true
    }
  });
  const skuMap = new Map(skusWithPrice.map((s) => [s.code, s]));
  const operations = payload.items.map((item) => {
    const skuData = skuMap.get(item.code);
    if (!skuData || !skuData.distributorPriceId) {
      throw new AppError(status27.NOT_FOUND, `SKU '${item.code}' Please Create the distributor price first before updating.`);
    }
    return prisma.distributorPrice.update({
      where: {
        id: skuData.distributorPriceId
      },
      data: {
        price: Number(item.price)
      },
      include: {
        ShipmentSku: {
          select: { code: true }
        }
      }
    });
  });
  const result = await prisma.$transaction(operations, {
    timeout: 15000
  });
  return result.map((res) => ({
    code: res.ShipmentSku[0]?.code || "",
    price: res.price
  }));
};
var distributorPriceService = {
  createDistributorPrices,
  getDistributorPrices,
  updateDistributorPrices
};

// src/modules/distributorPrice/distributorPrice.controller.ts
var createDistributorPrices2 = catchAsync(async (req, res) => {
  const payload = req.body;
  const result = await distributorPriceService.createDistributorPrices(payload);
  sendResponse(res, {
    status: status28.CREATED,
    success: true,
    message: "Distributor prices created successfully",
    data: { items: result }
  });
});
var getDistributorPrices2 = catchAsync(async (req, res) => {
  const result = await distributorPriceService.getDistributorPrices();
  sendResponse(res, {
    status: status28.OK,
    success: true,
    message: "Distributor prices fetched successfully",
    data: { items: result }
  });
});
var updateDistributorPrices2 = catchAsync(async (req, res) => {
  const payload = req.body;
  const result = await distributorPriceService.updateDistributorPrices(payload);
  sendResponse(res, {
    status: status28.OK,
    success: true,
    message: "Distributor prices updated successfully",
    data: { items: result }
  });
});
var distributorPriceController = {
  createDistributorPrices: createDistributorPrices2,
  getDistributorPrices: getDistributorPrices2,
  updateDistributorPrices: updateDistributorPrices2
};

// src/modules/distributorPrice/distributorPrice.route.ts
var router10 = Router10();
router10.post("/create-price", checkAuth(Role13.HEAD_OF_TRADE, Role13.FINANCE_CONTROLLER, Role13.SUPER_ADMIN), distributorPriceController.createDistributorPrices);
router10.get("/get-all-price", checkAuth(Role13.HEAD_OF_TRADE, Role13.FINANCE_CONTROLLER, Role13.SUPER_ADMIN), distributorPriceController.getDistributorPrices);
router10.patch("/update-price", checkAuth(Role13.HEAD_OF_TRADE, Role13.FINANCE_CONTROLLER, Role13.SUPER_ADMIN), distributorPriceController.updateDistributorPrices);
var distributorPriceRoutes = router10;

// src/modules/new-shipment/new-shipment.route.ts
import { Role as Role14 } from "@prisma/client";

// src/modules/new-shipment/new-shipment.controller.ts
import status30 from "http-status";

// src/modules/new-shipment/new-shipment.service.ts
import status29 from "http-status";
import { SalesPlanSource as SalesPlanSource2 } from "@prisma/client";
var createNewShipment = async (distributionHouseId, payload) => {
  if (!distributionHouseId) {
    throw new AppError(status29.BAD_REQUEST, "Distribution House ID is required");
  }
  if (!payload.items || payload.items.length === 0) {
    throw new AppError(status29.BAD_REQUEST, "Shipment items are required");
  }
  const allSkuCodes = [
    ...new Set(payload.items.map((item) => item.sttSkuId.trim()))
  ];
  const skus = await prisma.sttSku.findMany({
    where: {
      OR: [
        { code: { in: allSkuCodes, mode: "insensitive" } },
        { id: { in: allSkuCodes } }
      ]
    },
    select: {
      id: true,
      code: true
    }
  });
  const skuMap = new Map;
  skus.forEach((sku) => {
    if (sku.code) {
      skuMap.set(sku.code.toLowerCase(), sku.id);
    }
    skuMap.set(sku.id.toLowerCase(), sku.id);
  });
  const housePoints = await prisma.distributionPoints.findMany({
    where: { distributionHouseId },
    select: { id: true }
  });
  const disabledPerPoint = await Promise.all(housePoints.map((pt) => getDisabledSkuIds(pt.id, SalesPlanSource2.SHIPMENT)));
  const fullyDisabled = new Set(skus.map((sku) => sku.id).filter((id) => housePoints.length > 0 && disabledPerPoint.every((set) => set.has(id))));
  const operations = payload.items.map((item) => {
    const cleanSkuInput = item.sttSkuId.trim().toLowerCase();
    const actualSkuId = skuMap.get(cleanSkuInput);
    if (!actualSkuId) {
      throw new AppError(status29.BAD_REQUEST, `Invalid SKU Code or ID: '${item.sttSkuId}' does not exist in SttSku table.`);
    }
    if (fullyDisabled.has(actualSkuId)) {
      throw new AppError(status29.BAD_REQUEST, `SKU '${item.sttSkuId}' Sales Plan e Shipment source theke off kora ache`);
    }
    const inputValue = parseFloat(Number(item.shipmentQuantity || 0).toFixed(2));
    return prisma.newShipment.create({
      data: {
        onHandStock: inputValue,
        distributionHouseId,
        sttSku: {
          connect: [{ id: actualSkuId }]
        }
      },
      include: {
        sttSku: {
          select: {
            id: true,
            name: true,
            code: true
          }
        },
        distributionHouse: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
  });
  const results = await prisma.$transaction(operations);
  return results;
};
var getShipmentsByDistributionHouse = async (distributionHouseId) => {
  if (!distributionHouseId) {
    throw new AppError(status29.BAD_REQUEST, "Distribution House ID is required");
  }
  return await prisma.newShipment.findMany({
    where: {
      distributionHouseId
    },
    include: {
      sttSku: {
        select: {
          id: true,
          name: true,
          code: true
        }
      },
      distributionHouse: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });
};
var newShipmentService = {
  createNewShipment,
  getShipmentsByDistributionHouse
};

// src/modules/new-shipment/new-shipment.controller.ts
var createNewShipment2 = catchAsync(async (req, res) => {
  const { distributionHouseId } = req.params;
  const payload = req.body;
  const result = await newShipmentService.createNewShipment(distributionHouseId, payload);
  sendResponse(res, {
    status: status30.CREATED,
    success: true,
    message: "New shipment created successfully",
    data: result
  });
});
var getShipmentsByDistributionHouse2 = catchAsync(async (req, res) => {
  const { distributionHouseId } = req.params;
  const result = await newShipmentService.getShipmentsByDistributionHouse(distributionHouseId);
  sendResponse(res, {
    status: status30.OK,
    success: true,
    message: "Shipments retrieved successfully for distribution house",
    data: result
  });
});
var newShipmentController = {
  createNewShipment: createNewShipment2,
  getShipmentsByDistributionHouse: getShipmentsByDistributionHouse2
};

// src/modules/new-shipment/new-shipment.route.ts
import { Router as Router11 } from "express";
var router11 = Router11();
router11.post("/add-new/:distributionHouseId", checkAuth(Role14.BUSINESS_MANAGER, Role14.SUPER_ADMIN), newShipmentController.createNewShipment);
router11.get("/get-all/:distributionHouseId", checkAuth(Role14.BUSINESS_MANAGER, Role14.SUPER_ADMIN), newShipmentController.getShipmentsByDistributionHouse);
var newShipmentRoutes = router11;

// src/modules/shipmentDate/shipmentDate.route.ts
import { Role as Role15 } from "@prisma/client";
import { Router as Router12 } from "express";

// src/modules/shipmentDate/shipmentDate.controller.ts
import status32 from "http-status";

// src/modules/shipmentDate/shipmentDate.service.ts
import { ShipmentDateStatus as ShipmentDateStatus2 } from "@prisma/client";
import status31 from "http-status";
var getValidShipmentDates = async (offsetDays = 3, requiredDaysCount = 5) => {
  const validDates = [];
  const now = new Date;
  const bdTimeStr = now.toLocaleDateString("en-US", { timeZone: "Asia/Dhaka" });
  const today = new Date(bdTimeStr);
  let currentDate = new Date(today);
  currentDate.setDate(today.getDate() + offsetDays);
  currentDate.setHours(0, 0, 0, 0);
  const offDatesFromDb = await prisma.shipmentDate.findMany({
    where: {
      OR: [
        { isOffDate: ShipmentDateStatus2.TRUE },
        { isClosed: ShipmentDateStatus2.TRUE }
      ]
    },
    select: { shipmentDate: true }
  });
  const offDateSet = new Set(offDatesFromDb.map((item) => new Date(item.shipmentDate).toISOString().split("T")[0]));
  while (validDates.length < requiredDaysCount) {
    const isFriday = currentDate.getDay() === 5;
    const dateString = currentDate.toISOString().split("T")[0];
    const isCustomOffDay = offDateSet.has(dateString);
    if (!isFriday && !isCustomOffDay) {
      validDates.push(new Date(currentDate));
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }
  return validDates;
};
var getOrAutoCreateShipmentDates = async (offsetDays = 3, requiredDaysCount = 5) => {
  const validDates = await getValidShipmentDates(offsetDays, requiredDaysCount);
  const dateOperations = validDates.map((date) => {
    return prisma.shipmentDate.upsert({
      where: { shipmentDate: date },
      update: {},
      create: {
        shipmentDate: date,
        isClosed: ShipmentDateStatus2.FALSE,
        isOffDate: ShipmentDateStatus2.FALSE
      }
    });
  });
  return await prisma.$transaction(dateOperations);
};
var getAllShipmentDates = async () => {
  return await prisma.shipmentDate.findMany({
    orderBy: { shipmentDate: "asc" }
  });
};
var updateShipmentDateStatus = async (id, payload) => {
  const isExist = await prisma.shipmentDate.findUnique({
    where: { id }
  });
  if (!isExist) {
    throw new AppError(status31.NOT_FOUND, "Shipment date record not found");
  }
  return await prisma.shipmentDate.update({
    where: { id },
    data: {
      ...payload.isClosed && { isClosed: payload.isClosed },
      ...payload.isOffDate && { isOffDate: payload.isOffDate }
    }
  });
};
var shipmentDateService = {
  getOrAutoCreateShipmentDates,
  getAllShipmentDates,
  updateShipmentDateStatus
};

// src/modules/shipmentDate/shipmentDate.controller.ts
var getAutoGeneratedShipmentDates = catchAsync(async (req, res) => {
  const offsetDays = Number(req.query.offset) || 3;
  const count = Number(req.query.count) || 5;
  const result = await shipmentDateService.getOrAutoCreateShipmentDates(offsetDays, count);
  sendResponse(res, {
    status: status32.OK,
    success: true,
    message: "Shipment dates retrieved successfully",
    data: result
  });
});
var getAllShipmentDatesController = catchAsync(async (req, res) => {
  const result = await shipmentDateService.getAllShipmentDates();
  sendResponse(res, {
    status: status32.OK,
    success: true,
    message: "All shipment dates fetched successfully",
    data: result
  });
});
var updateShipmentDateStatusController = catchAsync(async (req, res) => {
  const { id } = req.params;
  const payload = req.body;
  const result = await shipmentDateService.updateShipmentDateStatus(id, payload);
  sendResponse(res, {
    status: status32.OK,
    success: true,
    message: "Shipment date status updated successfully",
    data: result
  });
});
var shipmentDateController = {
  getAutoGeneratedShipmentDates,
  getAllShipmentDatesController,
  updateShipmentDateStatusController
};

// src/modules/shipmentDate/shipmentDate.route.ts
var router12 = Router12();
router12.get("/active-dates", checkAuth(Role15.BUSINESS_MANAGER, Role15.SUPER_ADMIN), shipmentDateController.getAutoGeneratedShipmentDates);
router12.get("/", checkAuth(Role15.BUSINESS_MANAGER, Role15.SUPER_ADMIN), shipmentDateController.getAllShipmentDatesController);
router12.patch("/:id", checkAuth(Role15.BUSINESS_MANAGER, Role15.SUPER_ADMIN), shipmentDateController.updateShipmentDateStatusController);
var shipmentDateRoute = router12;

// src/modules/master-data/master-data.route.ts
import { Role as Role16 } from "@prisma/client";
import { Router as Router13 } from "express";

// src/modules/master-data/master-data.controller.ts
import status34 from "http-status";

// src/modules/master-data/master-data.service.ts
import { BusinessDateStatus } from "@prisma/client";
import status33 from "http-status";
var getSegments = async () => {
  return prisma.segment.findMany({
    orderBy: { name: "asc" },
    include: { family: { select: { id: true, name: true } } }
  });
};
var getFamilies = async (query) => {
  const where = {};
  if (query.segmentId)
    where.segmentId = query.segmentId;
  return prisma.family.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      segment: { select: { id: true, name: true } },
      brands: { select: { id: true, name: true } }
    }
  });
};
var getBrands = async (query) => {
  const where = {};
  if (query.familyId)
    where.familyId = query.familyId;
  if (query.segmentId)
    where.family = { segmentId: query.segmentId };
  if (query.search)
    where.name = { contains: String(query.search), mode: "insensitive" };
  return prisma.brand.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      family: {
        select: {
          id: true,
          name: true,
          segment: { select: { id: true, name: true } }
        }
      }
    }
  });
};
var getSttSkus = async (query) => {
  const where = {};
  if (query.brandId)
    where.brandId = query.brandId;
  if (query.familyId)
    where.familyId = query.familyId;
  if (query.segmentId)
    where.segmentId = query.segmentId;
  if (query.isActive)
    where.isActive = query.isActive;
  if (query.search) {
    where.OR = [
      { name: { contains: String(query.search), mode: "insensitive" } },
      { code: { contains: String(query.search), mode: "insensitive" } }
    ];
  }
  return prisma.sttSku.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      brand: { select: { id: true, name: true } },
      family: { select: { id: true, name: true } },
      segment: { select: { id: true, name: true } },
      retailerPrice: { select: { id: true, price: true } }
    }
  });
};
var getShipmentSkus = async (query) => {
  const where = {};
  if (query.isActive)
    where.isActive = query.isActive;
  if (query.search) {
    where.OR = [
      { name: { contains: String(query.search), mode: "insensitive" } },
      { code: { contains: String(query.search), mode: "insensitive" } }
    ];
  }
  return prisma.shipmentSku.findMany({ where, orderBy: { name: "asc" } });
};
var getStockSkus = async (query) => {
  const where = {};
  if (query.brandId)
    where.brandId = query.brandId;
  if (query.search) {
    where.OR = [
      { name: { contains: String(query.search), mode: "insensitive" } },
      { code: { contains: String(query.search), mode: "insensitive" } }
    ];
  }
  return prisma.stockManagementSku.findMany({
    where,
    orderBy: { name: "asc" }
  });
};
var getBusinessDates = async (query) => {
  const where = {};
  if (query.isClosed)
    where.isClosed = query.isClosed;
  if (query.from || query.to) {
    where.businessDate = {};
    if (query.from)
      where.businessDate.gte = new Date(query.from);
    if (query.to)
      where.businessDate.lte = new Date(query.to);
  }
  return prisma.businessDate.findMany({
    where,
    orderBy: { businessDate: "desc" }
  });
};
var getBusinessDateById = async (id) => {
  const result = await prisma.businessDate.findUnique({ where: { id } });
  if (!result)
    throw new AppError(status33.NOT_FOUND, "Business date not found");
  return result;
};
var createBusinessDate = async (_user, payload) => {
  const rawDate = payload.businessDate || payload.date;
  if (!rawDate) {
    throw new AppError(status33.BAD_REQUEST, "businessDate is required");
  }
  const businessDate = new Date(rawDate);
  if (Number.isNaN(businessDate.getTime())) {
    throw new AppError(status33.BAD_REQUEST, "Invalid businessDate");
  }
  const existing = await prisma.businessDate.findUnique({
    where: { businessDate }
  });
  if (existing) {
    throw new AppError(status33.CONFLICT, "Business date already exists");
  }
  return prisma.businessDate.create({
    data: {
      businessDate,
      date: payload.date ? new Date(payload.date) : businessDate,
      isClosed: payload.isClosed === BusinessDateStatus.TRUE ? BusinessDateStatus.TRUE : BusinessDateStatus.FALSE
    }
  });
};
var closeBusinessDate = async (id) => {
  await getBusinessDateById(id);
  return prisma.businessDate.update({
    where: { id },
    data: { isClosed: BusinessDateStatus.TRUE }
  });
};
var updateBusinessDate = async (id, payload) => {
  await getBusinessDateById(id);
  const data = {};
  if (payload.isClosed) {
    if (payload.isClosed !== BusinessDateStatus.TRUE && payload.isClosed !== BusinessDateStatus.FALSE) {
      throw new AppError(status33.BAD_REQUEST, "isClosed must be TRUE or FALSE");
    }
    data.isClosed = payload.isClosed;
  }
  if (payload.businessDate)
    data.businessDate = new Date(payload.businessDate);
  return prisma.businessDate.update({ where: { id }, data });
};
var masterDataService = {
  getSegments,
  getFamilies,
  getBrands,
  getSttSkus,
  getShipmentSkus,
  getStockSkus,
  getBusinessDates,
  getBusinessDateById,
  createBusinessDate,
  closeBusinessDate,
  updateBusinessDate
};

// src/modules/master-data/master-data.controller.ts
var list = (message, fn) => catchAsync(async (req, res) => {
  const result = await fn(req);
  sendResponse(res, {
    status: status34.OK,
    success: true,
    message,
    data: result
  });
});
var getSegments2 = list("Segments fetched successfully", () => masterDataService.getSegments());
var getFamilies2 = list("Families fetched successfully", (req) => masterDataService.getFamilies(req.query));
var getBrands2 = list("Brands fetched successfully", (req) => masterDataService.getBrands(req.query));
var getSttSkus2 = list("STT SKUs fetched successfully", (req) => masterDataService.getSttSkus(req.query));
var getShipmentSkus2 = list("Shipment SKUs fetched successfully", (req) => masterDataService.getShipmentSkus(req.query));
var getStockSkus2 = list("Stock SKUs fetched successfully", (req) => masterDataService.getStockSkus(req.query));
var getBusinessDates2 = list("Business dates fetched successfully", (req) => masterDataService.getBusinessDates(req.query));
var getBusinessDateById2 = list("Business date fetched successfully", (req) => masterDataService.getBusinessDateById(req.params.id));
var createBusinessDate2 = catchAsync(async (req, res) => {
  const result = await masterDataService.createBusinessDate(req.user, req.body);
  sendResponse(res, {
    status: status34.CREATED,
    success: true,
    message: "Business date created successfully",
    data: result
  });
});
var closeBusinessDate2 = catchAsync(async (req, res) => {
  const result = await masterDataService.closeBusinessDate(req.params.id);
  sendResponse(res, {
    status: status34.OK,
    success: true,
    message: "Business date closed successfully",
    data: result
  });
});
var updateBusinessDate2 = catchAsync(async (req, res) => {
  const result = await masterDataService.updateBusinessDate(req.params.id, req.body);
  sendResponse(res, {
    status: status34.OK,
    success: true,
    message: "Business date updated successfully",
    data: result
  });
});
var masterDataController = {
  getSegments: getSegments2,
  getFamilies: getFamilies2,
  getBrands: getBrands2,
  getSttSkus: getSttSkus2,
  getShipmentSkus: getShipmentSkus2,
  getStockSkus: getStockSkus2,
  getBusinessDates: getBusinessDates2,
  getBusinessDateById: getBusinessDateById2,
  createBusinessDate: createBusinessDate2,
  closeBusinessDate: closeBusinessDate2,
  updateBusinessDate: updateBusinessDate2
};

// src/modules/master-data/master-data.route.ts
var router13 = Router13();
router13.get(["/segment", "/segments"], checkAuth(...ALL_ROLES), masterDataController.getSegments);
router13.get(["/family", "/families"], checkAuth(...ALL_ROLES), masterDataController.getFamilies);
router13.get(["/brand", "/brands"], checkAuth(...ALL_ROLES), masterDataController.getBrands);
router13.get(["/stt-sku", "/stt-skus"], checkAuth(...ALL_ROLES), masterDataController.getSttSkus);
router13.get(["/shipment-sku", "/shipment-skus"], checkAuth(...ALL_ROLES), masterDataController.getShipmentSkus);
router13.get(["/stock-sku", "/stock-skus"], checkAuth(...ALL_ROLES), masterDataController.getStockSkus);
router13.get(["/business-date", "/business-dates"], checkAuth(...ALL_ROLES), masterDataController.getBusinessDates);
router13.get("/business-date/:id", checkAuth(...ALL_ROLES), masterDataController.getBusinessDateById);
var businessDateWriters = [
  Role16.SUPER_ADMIN,
  Role16.ADMIN,
  Role16.HEAD_OF_TRADE,
  Role16.BUSINESS_MANAGER
];
router13.post(["/business-date", "/business-dates"], checkAuth(...businessDateWriters), masterDataController.createBusinessDate);
router13.patch("/business-date/:id/close", checkAuth(...businessDateWriters), masterDataController.closeBusinessDate);
router13.patch("/business-date/:id", checkAuth(...businessDateWriters), masterDataController.updateBusinessDate);
var masterDataRoutes = router13;

// src/modules/web-entry/web-entry.route.ts
import { Role as Role18 } from "@prisma/client";
import { Router as Router14 } from "express";

// src/modules/web-entry/web-entry.controller.ts
import status36 from "http-status";

// src/modules/web-entry/web-entry.service.ts
import { BusinessDateStatus as BusinessDateStatus2, Role as Role17, RouteSubmitState, SalesPlanSource as SalesPlanSource3 } from "@prisma/client";
import status35 from "http-status";
var hierarchyNames = (point) => ({
  region: point.distributionHouse?.area?.region?.name || "",
  area: point.distributionHouse?.area?.name || "",
  territory: point.territory?.name || "",
  house: point.distributionHouse?.name || "",
  point: point.name || ""
});
var getOutletsByPoint = async (user, query) => {
  const pointId = resolvePointId(user, query.distributionPointId || query.pointId);
  const point = await assertPointAccess(user, pointId);
  const where = { distributionPointsId: pointId };
  if (query.routeNumber || query.route)
    where.routeNumber = String(query.routeNumber || query.route);
  if (query.section)
    where.section = String(query.section);
  if (query.channel)
    where.channel = String(query.channel);
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { retailerName: { contains: search, mode: "insensitive" } },
      { prismID: { contains: search, mode: "insensitive" } },
      { partnerCode: { contains: search, mode: "insensitive" } }
    ];
  }
  const limit = Math.min(5000, toInt(query.limit, 1000) || 1000);
  const [outlets, totalOutlets, gtcOutlets] = await Promise.all([
    prisma.outlet.findMany({
      where,
      take: limit,
      orderBy: [{ routeNumber: "asc" }, { section: "asc" }, { retailerName: "asc" }]
    }),
    prisma.outlet.count({ where: { distributionPointsId: pointId } }),
    prisma.outlet.count({
      where: { distributionPointsId: pointId, channel: "GTC" }
    })
  ]);
  return {
    point: { id: point.id, name: point.name, code: point.code },
    totalOutlets,
    gtcOutlets,
    outlets
  };
};
var resolveSku = async (input) => {
  const key = String(input || "").trim();
  if (!key)
    throw new AppError(status35.BAD_REQUEST, "sttSkuId is required");
  const sku = await prisma.sttSku.findFirst({
    where: {
      OR: [{ id: key }, { code: { equals: key, mode: "insensitive" } }]
    },
    include: { brand: { select: { id: true, name: true } } }
  });
  if (!sku)
    throw new AppError(status35.BAD_REQUEST, `Invalid SKU: ${key}`);
  return sku;
};
var resolveBrandSku = async (entry, notes) => {
  if (entry.sttSkuId || entry.skuId) {
    return resolveSku(entry.sttSkuId || entry.skuId);
  }
  const brandWhere = entry.brandId ? { id: entry.brandId } : entry.brandName || entry.brand ? { name: { equals: String(entry.brandName || entry.brand), mode: "insensitive" } } : null;
  if (!brandWhere) {
    throw new AppError(status35.BAD_REQUEST, "brandEntries te brandId/brandName ba sttSkuId lagbe");
  }
  const brand = await prisma.brand.findFirst({ where: brandWhere });
  if (!brand) {
    throw new AppError(status35.BAD_REQUEST, `Brand not found: ${entry.brandId || entry.brandName || entry.brand}`);
  }
  const skus = await prisma.sttSku.findMany({
    where: { brandId: brand.id, isActive: "ACTIVE" },
    orderBy: { name: "asc" },
    include: { brand: { select: { id: true, name: true } } }
  });
  if (skus.length === 0) {
    throw new AppError(status35.BAD_REQUEST, `Brand ${brand.name} er kono active SKU nai`);
  }
  if (skus.length > 1) {
    notes.push(`Brand ${brand.name} er ${skus.length}ta SKU ache, sttSkuId na deowai prothom SKU (${skus[0].name}) te entry bosano hoyeche`);
  }
  return skus[0];
};
var createSalesEntry = async (user, payload) => {
  const notes = [];
  if (!payload.businessDateId) {
    throw new AppError(status35.BAD_REQUEST, "businessDateId is required");
  }
  const businessDate = await prisma.businessDate.findUnique({
    where: { id: payload.businessDateId }
  });
  if (!businessDate) {
    throw new AppError(status35.NOT_FOUND, "Business date not found");
  }
  if (businessDate.isClosed === BusinessDateStatus2.TRUE) {
    throw new AppError(status35.BAD_REQUEST, "Business date is closed");
  }
  const pointId = resolvePointId(user, payload.distributionPointId || payload.pointId);
  const point = await assertPointAccess(user, pointId);
  if (!point.territoryId) {
    throw new AppError(status35.BAD_REQUEST, "Ei point er territory set kora nai, age territory assign korun");
  }
  const names = hierarchyNames(point);
  const multiplier = payload.unit === "thousand" ? 1000 : 1;
  const section = String(payload.section || payload.sectionId || "");
  const normalized = [];
  const brandAggregates = [];
  const brandEntries = payload.brandEntries || payload.brandMemo || payload.brandWiseMemo || [];
  for (const entry of brandEntries) {
    const sku = await resolveBrandSku(entry, notes);
    brandAggregates.push({
      sku,
      quantity: Math.round(toFloat(entry.quantity ?? entry.stt ?? entry.sales) * multiplier),
      memo: toInt(entry.memo),
      route: toInt(entry.route ?? payload.route, toInt(section))
    });
  }
  const rawEntries = Array.isArray(payload.entries) ? payload.entries : [];
  const allOutlet = payload.allOutlet === true || payload.mode === "allOutlet";
  if (allOutlet) {
    const classifications = Array.isArray(payload.classifications) ? payload.classifications.map(String) : [];
    const outletWhere = { distributionPointsId: pointId };
    if (section)
      outletWhere.section = section;
    if (payload.routeNumber || payload.route)
      outletWhere.routeNumber = String(payload.routeNumber || payload.route);
    let outlets = await prisma.outlet.findMany({ where: outletWhere });
    if (classifications.length > 0) {
      outlets = outlets.filter((o) => classifications.some((c) => [o.channel, o.subChannel, o.clusterType, o.geoClass, o.clusterName].map((v) => String(v || "").toLowerCase()).includes(c.toLowerCase())));
    }
    if (outlets.length === 0) {
      throw new AppError(status35.BAD_REQUEST, "Ei point/section/classification e kono outlet pawa jayni");
    }
    const defaultSkuInput = payload.sttSkuId || payload.defaultEntry?.sttSkuId;
    const overrideMap = new Map;
    for (const e of rawEntries) {
      const key = String(e.outletId || e.retailerCode || "");
      if (key)
        overrideMap.set(key, e);
    }
    for (const outlet of outlets) {
      const override = overrideMap.get(outlet.id) || overrideMap.get(outlet.prismID) || {};
      const skuInput = override.sttSkuId || defaultSkuInput;
      if (!skuInput) {
        throw new AppError(status35.BAD_REQUEST, "allOutlet mode e sttSkuId (ba defaultEntry.sttSkuId) lagbe");
      }
      const sku = await resolveSku(skuInput);
      normalized.push({
        outlet,
        sku,
        stt: Math.round(toFloat(override.stt ?? payload.stt ?? payload.defaultEntry?.stt) * multiplier),
        memo: toInt(override.memo ?? payload.memo ?? payload.defaultEntry?.memo),
        route: toInt(override.route, toInt(outlet.routeNumber)),
        section: outlet.section || section
      });
    }
  } else {
    for (const entry of rawEntries) {
      let outlet = null;
      if (entry.outletId) {
        outlet = await prisma.outlet.findUnique({
          where: { id: entry.outletId }
        });
      } else if (entry.retailerCode) {
        outlet = await prisma.outlet.findFirst({
          where: {
            OR: [
              { prismID: String(entry.retailerCode) },
              { partnerCode: String(entry.retailerCode) }
            ]
          }
        });
      }
      if (!outlet) {
        throw new AppError(status35.BAD_REQUEST, `Outlet not found: ${entry.outletId || entry.retailerCode || "(empty)"}`);
      }
      if (outlet.distributionPointsId && outlet.distributionPointsId !== pointId) {
        throw new AppError(status35.BAD_REQUEST, `Outlet ${outlet.prismID} ei point er under e na`);
      }
      const sku = await resolveSku(entry.sttSkuId || payload.sttSkuId);
      normalized.push({
        outlet,
        sku,
        stt: Math.round(toFloat(entry.stt) * multiplier),
        memo: toInt(entry.memo),
        route: toInt(entry.route, toInt(outlet.routeNumber)),
        section: outlet.section || section
      });
    }
  }
  const canEditSubmitted = [Role17.BUSINESS_MANAGER, Role17.SUPER_ADMIN, Role17.ADMIN].includes(user.role);
  if (!canEditSubmitted) {
    const submittedRoutes = await prisma.routeSubmitStatus.findMany({
      where: {
        businessDateId: payload.businessDateId,
        distributionPointId: pointId,
        status: RouteSubmitState.SUBMITTED
      }
    });
    if (submittedRoutes.length > 0) {
      const entryRoutes = new Set([
        ...normalized.map((n) => n.route),
        ...brandAggregates.map((b) => b.route)
      ]);
      const entrySections = new Set([
        ...normalized.map((n) => n.section).filter(Boolean),
        ...section ? [section] : []
      ]);
      const blocked = submittedRoutes.find((r) => entryRoutes.has(r.route) || r.section && entrySections.has(r.section));
      if (blocked) {
        throw new AppError(status35.FORBIDDEN, `Route ${blocked.route || blocked.section} already submitted, entry/edit block kora ache`);
      }
    }
  }
  if (normalized.length === 0 && brandAggregates.length === 0) {
    throw new AppError(status35.BAD_REQUEST, "entries, allOutlet ba brandEntries — ontoto ekta lagbe");
  }
  const byOutletResults = [];
  for (const item of normalized) {
    const retailerCode = item.outlet.prismID;
    const data = {
      region: item.outlet.region || names.region,
      area: item.outlet.area || names.area,
      distributionHouseId: point.distributionHouseId,
      territoryId: point.territoryId,
      distributionPointId: pointId,
      retailerName: item.outlet.retailerName,
      channel: item.outlet.channel,
      subChannel: item.outlet.subChannel,
      cluster: item.outlet.clusterName,
      clusterType: item.outlet.clusterType,
      tpg: item.outlet.tpg,
      stt: item.stt,
      memo: item.memo,
      total: item.stt,
      businessDateId: payload.businessDateId,
      sttSkuId: item.sku.id
    };
    const row = await prisma.byOutletStt.upsert({
      where: {
        retailerCode_businessDateId_sttSkuId: {
          retailerCode,
          businessDateId: payload.businessDateId,
          sttSkuId: item.sku.id
        }
      },
      create: { retailerCode, ...data },
      update: data
    });
    byOutletResults.push(row);
    if (!item.outlet.distributionPointsId) {
      await prisma.outlet.update({
        where: { id: item.outlet.id },
        data: { distributionPointsId: pointId }
      });
    }
  }
  const affectedSkuIds = [
    ...new Set([
      ...normalized.map((n) => n.sku.id),
      ...brandAggregates.map((b) => b.sku.id)
    ])
  ];
  const [disabledSss, disabledRouteStt, disabledRouteMemo] = await Promise.all([
    getDisabledSkuIds(pointId, SalesPlanSource3.SSS),
    getDisabledSkuIds(pointId, SalesPlanSource3.ROUTE_WISE_STT),
    getDisabledSkuIds(pointId, SalesPlanSource3.ROUTE_WISE_STT_MEMO)
  ]);
  const routeWiseSttResults = [];
  const routeWiseMemoResults = [];
  const sssResults = [];
  for (const skuId of affectedSkuIds) {
    const rows = await prisma.byOutletStt.findMany({
      where: {
        businessDateId: payload.businessDateId,
        distributionPointId: pointId,
        sttSkuId: skuId
      }
    });
    const outletsForRows = await prisma.outlet.findMany({
      where: { prismID: { in: rows.map((r) => r.retailerCode) } },
      select: { prismID: true, routeNumber: true, section: true }
    });
    const outletMap = new Map(outletsForRows.map((o) => [o.prismID, o]));
    const groups = new Map;
    for (const row of rows) {
      const route = toInt(outletMap.get(row.retailerCode)?.routeNumber);
      const group = groups.get(route) || { stt: 0, memoOutlets: 0, outlets: 0 };
      group.stt += row.stt;
      group.outlets += 1;
      if (row.memo > 0)
        group.memoOutlets += 1;
      groups.set(route, group);
    }
    for (const brandAgg of brandAggregates.filter((b) => b.sku.id === skuId)) {
      const group = groups.get(brandAgg.route) || {
        stt: 0,
        memoOutlets: 0,
        outlets: 0
      };
      group.stt += brandAgg.quantity;
      if (brandAgg.memo > 0)
        group.memoOutlets += brandAgg.memo;
      groups.set(brandAgg.route, group);
    }
    if (groups.size === 0)
      groups.set(0, { stt: 0, memoOutlets: 0, outlets: 0 });
    for (const [route, group] of groups) {
      const sttWhere = {
        businessDateId: payload.businessDateId,
        distributionPointId: pointId,
        sttSkuId: skuId,
        route
      };
      const existingStt = await prisma.routeWiseStt.findFirst({
        where: sttWhere
      });
      const routeWiseStt = disabledRouteStt.has(skuId) ? existingStt : existingStt ? await prisma.routeWiseStt.update({
        where: { id: existingStt.id },
        data: { totalStt: group.stt, ...names }
      }) : await prisma.routeWiseStt.create({
        data: { ...sttWhere, totalStt: group.stt, ...names }
      });
      if (routeWiseStt && !disabledRouteStt.has(skuId))
        routeWiseSttResults.push(routeWiseStt);
      const routeOutletCount = await prisma.outlet.count({
        where: {
          distributionPointsId: pointId,
          ...route ? { routeNumber: String(route) } : {},
          ...section ? { section } : {}
        }
      });
      const target = payload.targetOutlet !== undefined ? toInt(payload.targetOutlet) : routeOutletCount;
      const successfulCall = payload.successfulCall !== undefined ? toInt(payload.successfulCall) : group.memoOutlets;
      const memoWhere = { ...sttWhere };
      const existingMemo = await prisma.routeWiseMemo.findFirst({
        where: memoWhere
      });
      const routeWiseMemo = disabledRouteMemo.has(skuId) ? existingMemo : existingMemo ? await prisma.routeWiseMemo.update({
        where: { id: existingMemo.id },
        data: { target, successfulCall, ...names }
      }) : await prisma.routeWiseMemo.create({
        data: { ...memoWhere, target, successfulCall, ...names }
      });
      if (routeWiseMemo && !disabledRouteMemo.has(skuId))
        routeWiseMemoResults.push(routeWiseMemo);
      const sss = disabledSss.has(skuId) ? null : await upsertSalesSummary({
        businessDate,
        point,
        pointId,
        skuId,
        route,
        section: section || "A",
        routeWiseStt,
        routeWiseMemo,
        byOutletRow: byOutletResults.find((r) => r.sttSkuId === skuId),
        group,
        notes
      });
      if (sss)
        sssResults.push(sss);
    }
  }
  await writeAuditLog(user, {
    action: "SALES_ENTRY",
    module: "WEB_ENTRY",
    entity: "ByOutletStt",
    pointId,
    details: {
      businessDateId: payload.businessDateId,
      entries: normalized.length,
      brandEntries: brandAggregates.length
    }
  });
  return {
    businessDateId: payload.businessDateId,
    distributionPointId: pointId,
    section: section || null,
    entriesProcessed: normalized.length,
    brandEntriesProcessed: brandAggregates.length,
    byOutlet: byOutletResults,
    routeWiseStt: routeWiseSttResults,
    routeWiseMemo: routeWiseMemoResults,
    salesSummaryStatement: sssResults,
    notes
  };
};
var upsertSalesSummary = async (args) => {
  const {
    businessDate,
    point,
    pointId,
    skuId,
    route,
    section,
    routeWiseStt,
    routeWiseMemo,
    group,
    notes
  } = args;
  let retailerPrice = await prisma.retailerPrice.findFirst({
    where: { distributionPointId: pointId },
    orderBy: { updatedAt: "desc" }
  });
  if (!retailerPrice) {
    const sku = await prisma.sttSku.findUnique({
      where: { id: skuId },
      include: { retailerPrice: true }
    });
    retailerPrice = sku?.retailerPrice || null;
  }
  if (!retailerPrice) {
    retailerPrice = await prisma.retailerPrice.create({
      data: { price: 0, distributionPointId: pointId }
    });
    notes.push("Ei point er retailer price set chilo na, SSS er jonno price 0 diye record banano hoyeche — price book e price bosale value hisab thik hobe");
  }
  let byOutletRow = args.byOutletRow;
  if (!byOutletRow) {
    byOutletRow = await prisma.byOutletStt.findFirst({
      where: {
        businessDateId: businessDate.id,
        distributionPointId: pointId,
        sttSkuId: skuId
      }
    });
  }
  if (!byOutletRow) {
    notes.push("Brand wise entry te outlet row na thakay SSS aggregate ei SKU te banano jayni (route wise STT/memo update hoyeche)");
    return null;
  }
  let routeSection = await prisma.routeSection.findFirst({
    where: {
      distributionPointsId: pointId,
      routeWiseSttsId: routeWiseStt.id,
      routeWiseMemosId: routeWiseMemo.id
    }
  });
  if (!routeSection) {
    const dateKey = new Date(businessDate.businessDate).toISOString().slice(0, 10).replace(/-/g, "");
    const sttNumber = `AUTO-${dateKey}-${pointId.slice(0, 8)}-${section}`;
    let finalSubmit = await prisma.finalSubmit.findUnique({
      where: { sttNumber }
    });
    if (!finalSubmit) {
      finalSubmit = await prisma.finalSubmit.create({
        data: {
          date: businessDate.businessDate,
          point: point.name,
          sttNumber,
          value: 0,
          status: "PENDING",
          businessDateId: businessDate.id,
          sectionId: section,
          distributionPointId: pointId
        }
      });
    }
    routeSection = await prisma.routeSection.create({
      data: {
        routeNumber: route,
        distributionPointsId: pointId,
        routeWiseMemosId: routeWiseMemo.id,
        routeWiseSttsId: routeWiseStt.id,
        byOutletSttId: byOutletRow.id,
        finalSubmitId: finalSubmit.id
      }
    });
  }
  const totalVolume = group.stt;
  const totalValue = totalVolume * toFloat(retailerPrice.price);
  const existing = await prisma.salesSummaryStatement.findFirst({
    where: {
      businessDateId: businessDate.id,
      routeSectionId: routeSection.id,
      sttSkuId: skuId
    }
  });
  const data = {
    noOfOutlets: group.outlets,
    noOfMemos: group.memoOutlets,
    totalVolume,
    totalValue,
    netValue: totalValue,
    sectionId: section,
    retailerPriceId: retailerPrice.id
  };
  if (existing) {
    return prisma.salesSummaryStatement.update({
      where: { id: existing.id },
      data
    });
  }
  return prisma.salesSummaryStatement.create({
    data: {
      ...data,
      businessDateId: businessDate.id,
      routeSectionId: routeSection.id,
      sttSkuId: skuId
    }
  });
};
var getSummary = async (user, query) => {
  const pointId = query.distributionPointId || query.pointId;
  const where = {};
  if (query.businessDateId)
    where.businessDateId = query.businessDateId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      where.distributionPointId = { in: allowed };
  }
  const [byOutlet, routeWiseStt, routeWiseMemo] = await Promise.all([
    prisma.byOutletStt.findMany({
      where,
      include: { sttSku: { select: { id: true, name: true, code: true } } },
      orderBy: { retailerName: "asc" }
    }),
    prisma.routeWiseStt.findMany({
      where,
      include: { sttSku: { select: { id: true, name: true, code: true } } }
    }),
    prisma.routeWiseMemo.findMany({
      where,
      include: { sttSku: { select: { id: true, name: true, code: true } } }
    })
  ]);
  const totals = {
    totalStt: byOutlet.reduce((s, r) => s + r.stt, 0),
    totalMemo: byOutlet.reduce((s, r) => s + r.memo, 0),
    outletsWithEntry: byOutlet.length,
    routeWiseTotalStt: routeWiseStt.reduce((s, r) => s + r.totalStt, 0),
    targetOutlet: routeWiseMemo.reduce((s, r) => s + r.target, 0),
    successfulCall: routeWiseMemo.reduce((s, r) => s + r.successfulCall, 0)
  };
  return { totals, byOutlet, routeWiseStt, routeWiseMemo };
};
var resolveBusinessDate = async (input) => {
  const id = input.businessDateId;
  const dateValue = input.date || input.businessDate;
  let businessDate = null;
  if (id) {
    businessDate = await prisma.businessDate.findUnique({ where: { id } });
  } else if (dateValue) {
    const parsed = new Date(dateValue);
    if (!Number.isNaN(parsed.getTime())) {
      businessDate = await prisma.businessDate.findFirst({
        where: {
          businessDate: {
            gte: new Date(parsed.toISOString().slice(0, 10)),
            lt: new Date(new Date(parsed.toISOString().slice(0, 10)).getTime() + 24 * 60 * 60 * 1000)
          }
        }
      });
    }
  }
  if (!businessDate) {
    throw new AppError(status35.NOT_FOUND, "Business date not found");
  }
  return businessDate;
};
var syncData = async (user, payload) => {
  const businessDate = await resolveBusinessDate(payload);
  const pointId = resolvePointId(user, payload.distributionPointId || payload.pointId);
  const point = await assertPointAccess(user, pointId);
  const names = hierarchyNames(point);
  const notes = [];
  const rows = await prisma.byOutletStt.findMany({
    where: { businessDateId: businessDate.id, distributionPointId: pointId }
  });
  const existingRouteWise = await prisma.routeWiseStt.findMany({
    where: { businessDateId: businessDate.id, distributionPointId: pointId }
  });
  const skuIds = [
    ...new Set([
      ...rows.map((r) => r.sttSkuId),
      ...existingRouteWise.map((r) => r.sttSkuId)
    ])
  ];
  const outletsForRows = await prisma.outlet.findMany({
    where: { prismID: { in: rows.map((r) => r.retailerCode) } },
    select: { prismID: true, routeNumber: true, section: true }
  });
  const outletMap = new Map(outletsForRows.map((o) => [o.prismID, o]));
  const [disabledSss, disabledRouteStt, disabledRouteMemo] = await Promise.all([
    getDisabledSkuIds(pointId, SalesPlanSource3.SSS),
    getDisabledSkuIds(pointId, SalesPlanSource3.ROUTE_WISE_STT),
    getDisabledSkuIds(pointId, SalesPlanSource3.ROUTE_WISE_STT_MEMO)
  ]);
  const routeWiseSttResults = [];
  const routeWiseMemoResults = [];
  const sssResults = [];
  for (const skuId of skuIds) {
    const skuRows = rows.filter((r) => r.sttSkuId === skuId);
    const groups = new Map;
    for (const row of skuRows) {
      const route = toInt(outletMap.get(row.retailerCode)?.routeNumber);
      const group = groups.get(route) || { stt: 0, memoOutlets: 0, outlets: 0 };
      group.stt += row.stt;
      group.outlets += 1;
      if (row.memo > 0)
        group.memoOutlets += 1;
      groups.set(route, group);
    }
    for (const existing of existingRouteWise.filter((r) => r.sttSkuId === skuId)) {
      if (!groups.has(existing.route)) {
        groups.set(existing.route, {
          stt: existing.totalStt,
          memoOutlets: 0,
          outlets: 0
        });
      }
    }
    for (const [route, group] of groups) {
      const where = {
        businessDateId: businessDate.id,
        distributionPointId: pointId,
        sttSkuId: skuId,
        route
      };
      const existingStt = await prisma.routeWiseStt.findFirst({ where });
      const routeWiseStt = existingStt ? await prisma.routeWiseStt.update({
        where: { id: existingStt.id },
        data: { totalStt: group.stt, ...names }
      }) : await prisma.routeWiseStt.create({
        data: { ...where, totalStt: group.stt, ...names }
      });
      routeWiseSttResults.push(routeWiseStt);
      const routeOutletCount = await prisma.outlet.count({
        where: {
          distributionPointsId: pointId,
          ...route ? { routeNumber: String(route) } : {}
        }
      });
      const existingMemo = await prisma.routeWiseMemo.findFirst({ where });
      const routeWiseMemo = existingMemo ? await prisma.routeWiseMemo.update({
        where: { id: existingMemo.id },
        data: {
          target: existingMemo.target || routeOutletCount,
          successfulCall: Math.max(existingMemo.successfulCall, group.memoOutlets),
          ...names
        }
      }) : await prisma.routeWiseMemo.create({
        data: {
          ...where,
          target: routeOutletCount,
          successfulCall: group.memoOutlets,
          ...names
        }
      });
      routeWiseMemoResults.push(routeWiseMemo);
      const sss = disabledSss.has(skuId) ? null : await upsertSalesSummary({
        businessDate,
        point,
        pointId,
        skuId,
        route,
        section: "A",
        routeWiseStt,
        routeWiseMemo,
        byOutletRow: skuRows[0],
        group,
        notes
      });
      if (sss)
        sssResults.push(sss);
    }
  }
  return {
    synced: true,
    syncedAt: new Date().toISOString(),
    businessDateId: businessDate.id,
    distributionPointId: pointId,
    entriesSynced: rows.length,
    routeWiseStt: routeWiseSttResults,
    routeWiseMemo: routeWiseMemoResults,
    salesSummaryStatement: sssResults,
    notes
  };
};
var getRouteStatus = async (user, query) => {
  const businessDate = await resolveBusinessDate(query);
  const pointId = resolvePointId(user, query.distributionPointId || query.pointId);
  await assertPointAccess(user, pointId);
  const [outlets, statuses] = await Promise.all([
    prisma.outlet.findMany({
      where: { distributionPointsId: pointId },
      select: { routeNumber: true, section: true }
    }),
    prisma.routeSubmitStatus.findMany({
      where: { businessDateId: businessDate.id, distributionPointId: pointId }
    })
  ]);
  const routeMap = new Map;
  for (const outlet of outlets) {
    const route = toInt(outlet.routeNumber);
    const section = outlet.section || "";
    const key = `${route}|${section}`;
    if (!routeMap.has(key)) {
      routeMap.set(key, {
        route,
        section,
        status: RouteSubmitState.PENDING,
        outletCount: 0,
        submittedById: null,
        submittedAt: null
      });
    }
    routeMap.get(key).outletCount += 1;
  }
  for (const row of statuses) {
    const key = `${row.route}|${row.section}`;
    const existing = routeMap.get(key) || {
      route: row.route,
      section: row.section,
      outletCount: 0
    };
    routeMap.set(key, {
      ...existing,
      id: row.id,
      status: row.status,
      submittedById: row.submittedById,
      submittedAt: row.submittedAt
    });
  }
  const routes = [...routeMap.values()].sort((a, b) => a.route - b.route || String(a.section).localeCompare(String(b.section)));
  return {
    businessDateId: businessDate.id,
    distributionPointId: pointId,
    routes,
    allSubmitted: routes.length > 0 && routes.every((r) => r.status === RouteSubmitState.SUBMITTED)
  };
};
var routeFinalSubmit = async (user, payload) => {
  const businessDate = await resolveBusinessDate(payload);
  const pointId = resolvePointId(user, payload.distributionPointId || payload.pointId);
  await assertPointAccess(user, pointId);
  const route = toInt(payload.route ?? payload.routeNumber);
  const section = String(payload.section || payload.sectionId || "");
  if (!route && !section) {
    throw new AppError(status35.BAD_REQUEST, "route or section is required");
  }
  const existing = await prisma.routeSubmitStatus.findFirst({
    where: {
      businessDateId: businessDate.id,
      distributionPointId: pointId,
      route,
      section
    }
  });
  if (existing && existing.status === RouteSubmitState.SUBMITTED) {
    throw new AppError(status35.BAD_REQUEST, "Route already submitted");
  }
  const data = {
    status: RouteSubmitState.SUBMITTED,
    submittedById: user.id,
    submittedAt: new Date
  };
  const result = existing ? await prisma.routeSubmitStatus.update({
    where: { id: existing.id },
    data
  }) : await prisma.routeSubmitStatus.create({
    data: {
      businessDateId: businessDate.id,
      distributionPointId: pointId,
      route,
      section,
      ...data
    }
  });
  const routeStatus = await getRouteStatus(user, {
    businessDateId: businessDate.id,
    distributionPointId: pointId
  });
  return { ...result, allSubmitted: routeStatus.allSubmitted, routes: routeStatus.routes };
};
var webEntryService = {
  getOutletsByPoint,
  createSalesEntry,
  getSummary,
  syncData,
  getRouteStatus,
  routeFinalSubmit,
  resolveBusinessDate
};

// src/modules/web-entry/web-entry.controller.ts
var getOutletsByPoint2 = catchAsync(async (req, res) => {
  const query = { ...req.query, distributionPointId: req.params.pointId || req.query.distributionPointId };
  const result = await webEntryService.getOutletsByPoint(req.user, query);
  sendResponse(res, {
    status: status36.OK,
    success: true,
    message: "Point outlets fetched successfully",
    data: result
  });
});
var createSalesEntry2 = catchAsync(async (req, res) => {
  const result = await webEntryService.createSalesEntry(req.user, req.body);
  sendResponse(res, {
    status: status36.CREATED,
    success: true,
    message: "Sales entry saved successfully",
    data: result
  });
});
var getSummary2 = catchAsync(async (req, res) => {
  const result = await webEntryService.getSummary(req.user, req.query);
  sendResponse(res, {
    status: status36.OK,
    success: true,
    message: "Web entry summary fetched successfully",
    data: result
  });
});
var syncData2 = catchAsync(async (req, res) => {
  const result = await webEntryService.syncData(req.user, req.body || {});
  sendResponse(res, {
    status: status36.OK,
    success: true,
    message: "Data synced successfully",
    data: result
  });
});
var getRouteStatus2 = catchAsync(async (req, res) => {
  const result = await webEntryService.getRouteStatus(req.user, req.query);
  sendResponse(res, {
    status: status36.OK,
    success: true,
    message: "Route status fetched successfully",
    data: result
  });
});
var routeFinalSubmit2 = catchAsync(async (req, res) => {
  const result = await webEntryService.routeFinalSubmit(req.user, req.body || {});
  sendResponse(res, {
    status: status36.OK,
    success: true,
    message: "Route final submitted successfully",
    data: result
  });
});
var webEntryController = {
  getOutletsByPoint: getOutletsByPoint2,
  createSalesEntry: createSalesEntry2,
  getSummary: getSummary2,
  syncData: syncData2,
  getRouteStatus: getRouteStatus2,
  routeFinalSubmit: routeFinalSubmit2
};

// src/modules/web-entry/web-entry.route.ts
var router14 = Router14();
var salesRoles = [
  Role18.SUPER_ADMIN,
  Role18.ADMIN,
  Role18.HEAD_OF_TRADE,
  Role18.REGIONAL_MANAGER,
  Role18.REGIONAL_REPORTING_OFFICER,
  Role18.FG_SUPERVISOR,
  Role18.AREA_MANAGER,
  Role18.TERRITORY_OFFICER,
  Role18.BUSINESS_MANAGER,
  Role18.COMPUTER_OPERATOR
];
router14.get("/outlets", checkAuth(...salesRoles), webEntryController.getOutletsByPoint);
router14.get("/outlets/:pointId", checkAuth(...salesRoles), webEntryController.getOutletsByPoint);
router14.post(["/sales", "/"], checkAuth(...salesRoles), webEntryController.createSalesEntry);
router14.post("/sync", checkAuth(...salesRoles), webEntryController.syncData);
router14.get("/route-status", checkAuth(...ALL_ROLES), webEntryController.getRouteStatus);
router14.post("/route-final-submit", checkAuth(...salesRoles), webEntryController.routeFinalSubmit);
router14.get("/summary", checkAuth(...ALL_ROLES), webEntryController.getSummary);
var webEntryRoutes = router14;

// src/modules/stock/stock.route.ts
import { Role as Role19 } from "@prisma/client";
import { Router as Router15 } from "express";

// src/modules/stock/stock.controller.ts
import status38 from "http-status";

// src/modules/stock/stock.service.ts
import { IGTStatus } from "@prisma/client";
import status37 from "http-status";
var getStockManagement = async (_user, query) => {
  const where = {};
  if (query.businessDateId)
    where.businessDateId = query.businessDateId;
  if (query.stockManagementSkuId)
    where.stockManagementSkuId = query.stockManagementSkuId;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total, aggregate] = await Promise.all([
    prisma.stockManagement.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        stockManagementSku: { select: { id: true, name: true, code: true } },
        businessDate: { select: { id: true, businessDate: true } }
      }
    }),
    prisma.stockManagement.count({ where }),
    prisma.stockManagement.aggregate({
      where,
      _sum: { skuOpening: true, shipment: true, igt: true, stt: true, closing: true }
    })
  ]);
  return {
    data,
    totals: aggregate._sum,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var upsertStockEntry = async (_user, payload) => {
  const entries = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results = [];
  for (const entry of entries) {
    const businessDateId = entry.businessDateId || payload.businessDateId;
    const stockManagementSkuId = entry.stockManagementSkuId || entry.skuId || payload.stockManagementSkuId;
    if (!businessDateId || !stockManagementSkuId) {
      throw new AppError(status37.BAD_REQUEST, "businessDateId and stockManagementSkuId are required");
    }
    const [businessDate, sku] = await Promise.all([
      prisma.businessDate.findUnique({ where: { id: businessDateId } }),
      prisma.stockManagementSku.findUnique({
        where: { id: stockManagementSkuId }
      })
    ]);
    if (!businessDate)
      throw new AppError(status37.NOT_FOUND, "Business date not found");
    if (!sku)
      throw new AppError(status37.BAD_REQUEST, "Invalid stockManagementSkuId");
    const existing = await prisma.stockManagement.findFirst({
      where: { businessDateId, stockManagementSkuId }
    });
    const skuOpening = toInt(entry.skuOpening ?? entry.opening ?? existing?.skuOpening);
    const shipment = toInt(entry.shipment ?? existing?.shipment);
    const igt = toInt(entry.igt ?? existing?.igt);
    const stt = toInt(entry.stt ?? existing?.stt);
    const closing = entry.closing !== undefined ? toInt(entry.closing) : skuOpening + shipment + igt - stt;
    const data = { skuOpening, shipment, igt, stt, closing };
    results.push(existing ? await prisma.stockManagement.update({
      where: { id: existing.id },
      data,
      include: {
        stockManagementSku: { select: { id: true, name: true, code: true } }
      }
    }) : await prisma.stockManagement.create({
      data: { ...data, businessDateId, stockManagementSkuId },
      include: {
        stockManagementSku: { select: { id: true, name: true, code: true } }
      }
    }));
  }
  return results;
};
var getStockReport = async (user, query) => {
  const stock = await getStockManagement(user, { ...query, limit: 100 });
  const allowedPointIds = await getAllowedPointIds(user);
  const ownWhere = {};
  if (allowedPointIds !== null)
    ownWhere.distributionPointId = { in: allowedPointIds };
  const ownAggregate = await prisma.ownPointDistribution.aggregate({
    where: ownWhere,
    _sum: { pointOnHandStock: true, transferableAmount: true },
    _count: { id: true }
  });
  return {
    stockManagement: stock.data,
    totals: stock.totals,
    transfers: (await getTransferReport(user, query)).data,
    ownPoint: {
      rows: ownAggregate._count.id,
      pointOnHandStock: ownAggregate._sum.pointOnHandStock || 0,
      transferableAmount: ownAggregate._sum.transferableAmount || 0
    }
  };
};
var getIgtList = async (user, query) => {
  const where = {};
  const houseId = query.distributionHouseId || query.houseId;
  if (houseId) {
    await assertHouseAccess(user, houseId);
    where.distributionHouseId = houseId;
  } else {
    const allowed = await getAllowedHouseIds(user);
    if (allowed !== null)
      where.distributionHouseId = { in: allowed };
  }
  if (query.status)
    where.PendingTransfer = query.status;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.addNewIgt.findMany({
      where,
      skip,
      take,
      orderBy: { id: "desc" },
      include: {
        distributionHouse: { select: { id: true, name: true, code: true } }
      }
    }),
    prisma.addNewIgt.count({ where })
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var createIgt = async (user, payload) => {
  const houseId = payload.distributionHouseId || payload.houseId || user.distributionHouseId;
  if (!houseId) {
    throw new AppError(status37.BAD_REQUEST, "distributionHouseId is required");
  }
  await assertHouseAccess(user, houseId);
  const availableAmount = toFloat(payload.AvailableAmount ?? payload.availableAmount ?? payload.amount);
  return prisma.addNewIgt.create({
    data: {
      distributionHouseId: houseId,
      AvailableAmount: availableAmount,
      PendingTransfer: payload.PendingTransfer === IGTStatus.PENDING || payload.status === IGTStatus.PENDING ? IGTStatus.PENDING : IGTStatus.NO_PENDING
    },
    include: {
      distributionHouse: { select: { id: true, name: true, code: true } }
    }
  });
};
var getIgtOrThrow = async (user, id) => {
  const igt = await prisma.addNewIgt.findUnique({ where: { id } });
  if (!igt)
    throw new AppError(status37.NOT_FOUND, "IGT record not found");
  await assertHouseAccess(user, igt.distributionHouseId);
  return igt;
};
var updateIgtStatus = async (user, id, payload, action) => {
  await getIgtOrThrow(user, id);
  const rawStatus = payload?.status || payload?.PendingTransfer;
  const nextStatus = action || rawStatus === IGTStatus.NO_PENDING ? IGTStatus.NO_PENDING : rawStatus === IGTStatus.PENDING ? IGTStatus.PENDING : null;
  if (!nextStatus) {
    throw new AppError(status37.BAD_REQUEST, "status must be PENDING or NO_PENDING");
  }
  const data = { PendingTransfer: nextStatus };
  if (payload?.AvailableAmount !== undefined || payload?.availableAmount !== undefined) {
    data.AvailableAmount = toFloat(payload.AvailableAmount ?? payload.availableAmount);
  }
  const updated = await prisma.addNewIgt.update({
    where: { id },
    data,
    include: {
      distributionHouse: { select: { id: true, name: true, code: true } }
    }
  });
  return { ...updated, action: action || null };
};
var getOwnPointDistribution = async (user, query) => {
  const where = {};
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      where.distributionPointId = { in: allowed };
  }
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total, aggregate] = await Promise.all([
    prisma.ownPointDistribution.findMany({
      where,
      skip,
      take,
      orderBy: { updatedAt: "desc" },
      include: {
        distributionPoints: { select: { id: true, name: true, code: true } },
        sttSku: { select: { id: true, name: true, code: true } }
      }
    }),
    prisma.ownPointDistribution.count({ where }),
    prisma.ownPointDistribution.aggregate({
      where,
      _sum: { pointOnHandStock: true, transferableAmount: true }
    })
  ]);
  return {
    data,
    totals: aggregate._sum,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var upsertOwnPoint = async (pointId, sttSkuId, pointOnHandStock, transferableAmount) => {
  const existing = await prisma.ownPointDistribution.findFirst({
    where: { distributionPointId: pointId, sttSkuId }
  });
  if (existing) {
    return prisma.ownPointDistribution.update({
      where: { id: existing.id },
      data: { pointOnHandStock, transferableAmount },
      include: {
        distributionPoints: { select: { id: true, name: true } },
        sttSku: { select: { id: true, name: true, code: true } }
      }
    });
  }
  return prisma.ownPointDistribution.create({
    data: {
      distributionPointId: pointId,
      sttSkuId,
      pointOnHandStock,
      transferableAmount
    },
    include: {
      distributionPoints: { select: { id: true, name: true } },
      sttSku: { select: { id: true, name: true, code: true } }
    }
  });
};
var createOwnPointEntry = async (user, payload) => {
  const pointId = resolvePointId(user, payload.distributionPointId || payload.pointId);
  await assertPointAccess(user, pointId);
  const entries = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results = [];
  for (const entry of entries) {
    const sttSkuId = entry.sttSkuId || entry.skuId;
    if (!sttSkuId)
      throw new AppError(status37.BAD_REQUEST, "sttSkuId is required");
    const sku = await prisma.sttSku.findUnique({ where: { id: sttSkuId } });
    if (!sku)
      throw new AppError(status37.BAD_REQUEST, `Invalid sttSkuId: ${sttSkuId}`);
    results.push(await upsertOwnPoint(pointId, sttSkuId, toFloat(entry.pointOnHandStock ?? entry.onHandStock ?? entry.opening), toInt(entry.transferableAmount ?? entry.transferAmount)));
  }
  return results;
};
var transferOwnPoint = async (user, payload) => {
  const fromPointId = payload.fromPointId || payload.fromDistributionPointId || user.distributionPointId;
  const toPointId = payload.toPointId || payload.toDistributionPointId;
  const sttSkuId = payload.sttSkuId || payload.skuId;
  const amount = toFloat(payload.amount ?? payload.transferAmount ?? payload.quantity);
  if (!fromPointId || !toPointId || !sttSkuId || amount <= 0) {
    throw new AppError(status37.BAD_REQUEST, "fromPointId, toPointId, sttSkuId and positive amount are required");
  }
  if (fromPointId === toPointId) {
    throw new AppError(status37.BAD_REQUEST, "From and to point cannot be same");
  }
  await assertPointAccess(user, fromPointId);
  const toPoint = await prisma.distributionPoints.findUnique({
    where: { id: toPointId }
  });
  if (!toPoint)
    throw new AppError(status37.NOT_FOUND, "To point not found");
  const fromRow = await prisma.ownPointDistribution.findFirst({
    where: { distributionPointId: fromPointId, sttSkuId }
  });
  if (!fromRow || fromRow.pointOnHandStock < amount) {
    throw new AppError(status37.BAD_REQUEST, "Insufficient on-hand stock at from point");
  }
  const toRow = await prisma.ownPointDistribution.findFirst({
    where: { distributionPointId: toPointId, sttSkuId }
  });
  const fromPoint = await prisma.distributionPoints.findUnique({
    where: { id: fromPointId },
    select: { id: true, name: true, code: true }
  });
  const sku = await prisma.sttSku.findUnique({
    where: { id: sttSkuId },
    select: { id: true, name: true, code: true }
  });
  const [updatedFrom, updatedTo] = await prisma.$transaction([
    prisma.ownPointDistribution.update({
      where: { id: fromRow.id },
      data: {
        pointOnHandStock: fromRow.pointOnHandStock - amount,
        transferableAmount: Math.max(0, fromRow.transferableAmount - Math.round(amount))
      }
    }),
    toRow ? prisma.ownPointDistribution.update({
      where: { id: toRow.id },
      data: { pointOnHandStock: toRow.pointOnHandStock + amount }
    }) : prisma.ownPointDistribution.create({
      data: {
        distributionPointId: toPointId,
        sttSkuId,
        pointOnHandStock: amount,
        transferableAmount: 0
      }
    })
  ]);
  const transferLog = await prisma.stockTransferLog.create({
    data: {
      fromPointId,
      fromPointName: fromPoint?.name || "",
      toPointId,
      toPointName: toPoint.name,
      sttSkuId,
      sttSkuName: sku?.name || null,
      amount,
      transferredById: user.id
    }
  });
  await writeAuditLog(user, {
    action: "STOCK_TRANSFER",
    module: "STOCK",
    entity: "StockTransferLog",
    entityId: transferLog.id,
    pointId: fromPointId,
    details: {
      transferPoint: fromPoint?.name,
      receiverPoint: toPoint.name,
      sku: sku?.name,
      amount
    }
  });
  return {
    from: updatedFrom,
    to: updatedTo,
    amount,
    transferPoint: fromPoint,
    receiverPoint: { id: toPoint.id, name: toPoint.name, code: toPoint.code },
    sku,
    transferLog
  };
};
var getTransferReport = async (user, query) => {
  const where = {};
  const pointId = query.pointId || query.distributionPointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.OR = [{ fromPointId: pointId }, { toPointId: pointId }];
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) {
      where.OR = [
        { fromPointId: { in: allowed } },
        { toPointId: { in: allowed } }
      ];
    }
  }
  if (query.fromPointId)
    where.fromPointId = query.fromPointId;
  if (query.toPointId)
    where.toPointId = query.toPointId;
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from)
      where.createdAt.gte = new Date(query.from);
    if (query.to)
      where.createdAt.lt = new Date(new Date(query.to).getTime() + 24 * 60 * 60 * 1000);
  }
  if (query.search) {
    const search = String(query.search);
    where.AND = [
      ...where.OR ? [{ OR: where.OR }] : [],
      {
        OR: [
          { fromPointName: { contains: search, mode: "insensitive" } },
          { toPointName: { contains: search, mode: "insensitive" } },
          { sttSkuName: { contains: search, mode: "insensitive" } }
        ]
      }
    ];
    delete where.OR;
  }
  const { page, limit, skip, take } = getPagination(query);
  const [rows, total, aggregate] = await Promise.all([
    prisma.stockTransferLog.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" }
    }),
    prisma.stockTransferLog.count({ where }),
    prisma.stockTransferLog.aggregate({ where, _sum: { amount: true } })
  ]);
  const data = rows.map((r) => ({
    ...r,
    transferPoint: r.fromPointName,
    receiverPoint: r.toPointName,
    date: r.createdAt
  }));
  return {
    data,
    totals: { totalAmount: aggregate._sum.amount || 0, transfers: total },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var stockService = {
  getStockManagement,
  upsertStockEntry,
  getStockReport,
  getIgtList,
  createIgt,
  updateIgtStatus,
  getOwnPointDistribution,
  createOwnPointEntry,
  transferOwnPoint,
  getTransferReport
};

// src/modules/stock/stock.controller.ts
var respond = (message, code, fn) => catchAsync(async (req, res) => {
  const result = await fn(req);
  sendResponse(res, {
    status: code,
    success: true,
    message,
    data: result?.data ?? result,
    meta: result?.meta
  });
});
var getStockManagement2 = respond("Stock management fetched successfully", status38.OK, (req) => stockService.getStockManagement(req.user, req.query));
var createStockEntry = respond("Stock entry saved successfully", status38.CREATED, (req) => stockService.upsertStockEntry(req.user, req.body));
var getStockReport2 = respond("Stock report fetched successfully", status38.OK, (req) => stockService.getStockReport(req.user, req.query));
var getIgtList2 = respond("IGT list fetched successfully", status38.OK, (req) => stockService.getIgtList(req.user, req.query));
var createIgt2 = respond("IGT created successfully", status38.CREATED, (req) => stockService.createIgt(req.user, req.body));
var updateIgtStatus2 = respond("IGT status updated successfully", status38.OK, (req) => stockService.updateIgtStatus(req.user, req.params.id, req.body));
var acceptIgt = respond("IGT accepted successfully", status38.OK, (req) => stockService.updateIgtStatus(req.user, req.params.id, req.body || {}, "accept"));
var rejectIgt = respond("IGT rejected successfully", status38.OK, (req) => stockService.updateIgtStatus(req.user, req.params.id, req.body || {}, "reject"));
var getOwnPointDistribution2 = respond("Own point distribution fetched successfully", status38.OK, (req) => stockService.getOwnPointDistribution(req.user, req.query));
var createOwnPointEntry2 = respond("Own point distribution saved successfully", status38.CREATED, (req) => stockService.createOwnPointEntry(req.user, req.body));
var transferOwnPoint2 = respond("Point to point transfer completed successfully", status38.OK, (req) => stockService.transferOwnPoint(req.user, req.body));
var getTransferReport2 = respond("Stock transfer report fetched successfully", status38.OK, (req) => stockService.getTransferReport(req.user, req.query));
var stockController = {
  getTransferReport: getTransferReport2,
  getStockManagement: getStockManagement2,
  createStockEntry,
  getStockReport: getStockReport2,
  getIgtList: getIgtList2,
  createIgt: createIgt2,
  updateIgtStatus: updateIgtStatus2,
  acceptIgt,
  rejectIgt,
  getOwnPointDistribution: getOwnPointDistribution2,
  createOwnPointEntry: createOwnPointEntry2,
  transferOwnPoint: transferOwnPoint2
};

// src/modules/stock/stock.route.ts
var router15 = Router15();
var stockWriters = [
  Role19.SUPER_ADMIN,
  Role19.ADMIN,
  Role19.HEAD_OF_TRADE,
  Role19.FG_SUPERVISOR,
  Role19.BUSINESS_MANAGER,
  Role19.COMPUTER_OPERATOR,
  Role19.TERRITORY_OFFICER,
  Role19.AREA_MANAGER
];
router15.get("/stock-management", checkAuth(...ALL_ROLES), stockController.getStockManagement);
router15.post("/stock-management", checkAuth(...stockWriters), stockController.createStockEntry);
router15.get("/report", checkAuth(...ALL_ROLES), stockController.getStockReport);
router15.get("/transfer-report", checkAuth(...ALL_ROLES), stockController.getTransferReport);
router15.get("/igt", checkAuth(...ALL_ROLES), stockController.getIgtList);
router15.post("/igt", checkAuth(...stockWriters), stockController.createIgt);
router15.patch("/igt/:id/status", checkAuth(...stockWriters), stockController.updateIgtStatus);
router15.patch("/igt/:id/accept", checkAuth(...stockWriters), stockController.acceptIgt);
router15.post("/igt/:id/accept", checkAuth(...stockWriters), stockController.acceptIgt);
router15.patch("/igt/:id/reject", checkAuth(...stockWriters), stockController.rejectIgt);
router15.post("/igt/:id/reject", checkAuth(...stockWriters), stockController.rejectIgt);
router15.get("/own-point", checkAuth(...ALL_ROLES), stockController.getOwnPointDistribution);
router15.post("/own-point", checkAuth(...stockWriters), stockController.createOwnPointEntry);
router15.post("/own-point/transfer", checkAuth(...stockWriters), stockController.transferOwnPoint);
router15.post("/point-to-point", checkAuth(...stockWriters), stockController.transferOwnPoint);
router15.post("/point-opening", checkAuth(...stockWriters), stockController.createOwnPointEntry);
var stockRoutes = router15;

// src/modules/sales-plan/sales-plan.route.ts
import { Role as Role20 } from "@prisma/client";
import { Router as Router16 } from "express";

// src/modules/sales-plan/sales-plan.controller.ts
import status40 from "http-status";

// src/modules/sales-plan/sales-plan.service.ts
import { SalesPlanStatus } from "@prisma/client";
import status39 from "http-status";
var includePoint = {
  distributionPoints: { select: { id: true, name: true, code: true } }
};
var getSalesPlans = async (user, query) => {
  const where = {};
  const pointId = query.pointId || query.distributionPointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.pointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      where.pointId = { in: allowed };
  }
  if (query.status)
    where.status = query.status;
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.salesPlan.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: includePoint
    }),
    prisma.salesPlan.count({ where })
  ]);
  const skuIds = [...new Set(data.map((d) => d.sttSkuId))];
  const skus = await prisma.sttSku.findMany({
    where: { id: { in: skuIds } },
    select: { id: true, name: true, code: true }
  });
  const skuMap = new Map(skus.map((s) => [s.id, s]));
  return {
    data: data.map((d) => ({ ...d, sttSku: skuMap.get(d.sttSkuId) || null })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var getSalesPlanById = async (user, id) => {
  const plan = await prisma.salesPlan.findUnique({
    where: { id },
    include: includePoint
  });
  if (!plan)
    throw new AppError(status39.NOT_FOUND, "Sales plan not found");
  await assertPointAccess(user, plan.pointId);
  return plan;
};
var validateStatus = (value) => {
  if (value !== undefined && value !== SalesPlanStatus.ACTIVE && value !== SalesPlanStatus.INACTIVE) {
    throw new AppError(status39.BAD_REQUEST, "status must be ACTIVE or INACTIVE");
  }
  return value;
};
var createSalesPlan = async (user, payload) => {
  const entries = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results = [];
  for (const entry of entries) {
    const pointId = resolvePointId(user, entry.pointId || entry.distributionPointId || payload.pointId || payload.distributionPointId);
    await assertPointAccess(user, pointId);
    const sttSkuId = entry.sttSkuId || payload.sttSkuId;
    if (!sttSkuId)
      throw new AppError(status39.BAD_REQUEST, "sttSkuId is required");
    const sku = await prisma.sttSku.findUnique({ where: { id: sttSkuId } });
    if (!sku)
      throw new AppError(status39.BAD_REQUEST, `Invalid sttSkuId: ${sttSkuId}`);
    results.push(await prisma.salesPlan.create({
      data: {
        pointId,
        sttSkuId,
        status: validateStatus(entry.status) || SalesPlanStatus.ACTIVE,
        effectiveFrom: entry.effectiveFrom ? new Date(entry.effectiveFrom) : payload.effectiveFrom ? new Date(payload.effectiveFrom) : null,
        effectiveTo: entry.effectiveTo ? new Date(entry.effectiveTo) : payload.effectiveTo ? new Date(payload.effectiveTo) : null,
        createdById: user.id
      },
      include: includePoint
    }));
  }
  return results.length === 1 ? results[0] : results;
};
var updateSalesPlan = async (user, id, payload) => {
  await getSalesPlanById(user, id);
  const data = { updatedById: user.id };
  if (payload.status !== undefined)
    data.status = validateStatus(payload.status);
  if (payload.effectiveFrom !== undefined)
    data.effectiveFrom = payload.effectiveFrom ? new Date(payload.effectiveFrom) : null;
  if (payload.effectiveTo !== undefined)
    data.effectiveTo = payload.effectiveTo ? new Date(payload.effectiveTo) : null;
  if (payload.sttSkuId) {
    const sku = await prisma.sttSku.findUnique({ where: { id: payload.sttSkuId } });
    if (!sku)
      throw new AppError(status39.BAD_REQUEST, "Invalid sttSkuId");
    data.sttSkuId = payload.sttSkuId;
  }
  const pointId = payload.pointId || payload.distributionPointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    data.pointId = pointId;
  }
  return prisma.salesPlan.update({ where: { id }, data, include: includePoint });
};
var updateSalesPlanStatus = async (user, id, payload) => {
  const statusValue = validateStatus(payload.status);
  if (!statusValue)
    throw new AppError(status39.BAD_REQUEST, "status is required");
  return updateSalesPlan(user, id, { status: statusValue });
};
var resolveSource = (value) => {
  const source = parseSalesPlanSource(value);
  if (!source) {
    throw new AppError(status39.BAD_REQUEST, "source must be SHIPMENT, SSS, ROUTE_WISE_STT, ROUTE_WISE_STT_MEMO or SHIPMENT_ORDER");
  }
  return source;
};
var getSkuControls = async (user, query) => {
  const source = resolveSource(query.source);
  const pointId = resolvePointId(user, query.pointId || query.distributionPointId);
  const point = await assertPointAccess(user, pointId);
  const skuQuery = source === SHIPMENT_ORDER_SOURCE ? prisma.shipmentSku.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      packSize: true,
      isActive: true
    }
  }).then((rows) => rows.map((row) => ({ ...row, brand: null, family: null }))) : prisma.sttSku.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      packSize: true,
      isActive: true,
      brand: { select: { id: true, name: true } },
      family: { select: { id: true, name: true } }
    }
  });
  const [skus, controls] = await Promise.all([
    skuQuery,
    prisma.salesPlanSkuControl.findMany({
      where: { pointId, source }
    })
  ]);
  const controlMap = new Map(controls.map((c) => [c.sttSkuId, c]));
  const editorIds = [
    ...new Set(controls.map((c) => c.updatedById).filter(Boolean))
  ];
  const editors = editorIds.length ? await prisma.user.findMany({
    where: { id: { in: editorIds } },
    select: { id: true, name: true, email: true, role: true }
  }) : [];
  const editorMap = new Map(editors.map((e) => [e.id, e]));
  const data = skus.map((sku) => {
    const control = controlMap.get(sku.id);
    return {
      sttSkuId: sku.id,
      skuName: sku.name,
      skuCode: sku.code,
      packSize: sku.packSize,
      brand: sku.brand?.name || "",
      family: sku.family?.name || "",
      isEnabled: control ? control.isEnabled : true,
      lastEditedAt: control ? control.updatedAt : null,
      lastEditedBy: control?.updatedById ? editorMap.get(control.updatedById) || null : null
    };
  });
  const lastEdited = controls.length ? controls.reduce((a, b) => new Date(a.updatedAt) > new Date(b.updatedAt) ? a : b) : null;
  return {
    point: { id: point.id, name: point.name, code: point.code },
    source,
    data,
    summary: {
      totalSku: data.length,
      onCount: data.filter((d) => d.isEnabled).length,
      offCount: data.filter((d) => !d.isEnabled).length,
      lastEditedAt: lastEdited ? lastEdited.updatedAt : null,
      lastEditedBy: lastEdited?.updatedById ? editorMap.get(lastEdited.updatedById) || null : null
    }
  };
};
var updateSkuControl = async (user, payload) => {
  const source = resolveSource(payload.source);
  const pointId = resolvePointId(user, payload.pointId || payload.distributionPointId);
  await assertPointAccess(user, pointId);
  const entries = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results = [];
  for (const entry of entries) {
    const sttSkuId = entry.sttSkuId || entry.skuId;
    if (!sttSkuId)
      throw new AppError(status39.BAD_REQUEST, "sttSkuId is required");
    if (typeof entry.isEnabled !== "boolean") {
      throw new AppError(status39.BAD_REQUEST, "isEnabled must be true or false");
    }
    const sku = source === SHIPMENT_ORDER_SOURCE ? await prisma.shipmentSku.findUnique({ where: { id: sttSkuId } }) : await prisma.sttSku.findUnique({ where: { id: sttSkuId } });
    if (!sku)
      throw new AppError(status39.BAD_REQUEST, `Invalid sttSkuId: ${sttSkuId}`);
    const before = await prisma.salesPlanSkuControl.findUnique({
      where: { pointId_source_sttSkuId: { pointId, source, sttSkuId } }
    });
    const saved = await prisma.salesPlanSkuControl.upsert({
      where: { pointId_source_sttSkuId: { pointId, source, sttSkuId } },
      create: {
        pointId,
        source,
        sttSkuId,
        isEnabled: entry.isEnabled,
        updatedById: user.id
      },
      update: { isEnabled: entry.isEnabled, updatedById: user.id }
    });
    await writeAuditLog(user, {
      action: entry.isEnabled ? "SKU_ON" : "SKU_OFF",
      module: "SALES_PLAN",
      entity: "SalesPlanSkuControl",
      entityId: saved.id,
      pointId,
      details: {
        source,
        sttSkuId,
        skuName: sku.name,
        before: before ? before.isEnabled : true,
        after: entry.isEnabled
      }
    });
    results.push({
      ...saved,
      skuName: sku.name,
      lastEditedAt: saved.updatedAt,
      lastEditedById: user.id
    });
  }
  return results.length === 1 ? results[0] : results;
};
var salesPlanService = {
  getSkuControls,
  updateSkuControl,
  getSalesPlans,
  getSalesPlanById,
  createSalesPlan,
  updateSalesPlan,
  updateSalesPlanStatus
};

// src/modules/sales-plan/sales-plan.controller.ts
var getSalesPlans2 = catchAsync(async (req, res) => {
  const result = await salesPlanService.getSalesPlans(req.user, req.query);
  sendResponse(res, {
    status: status40.OK,
    success: true,
    message: "Sales plans fetched successfully",
    data: result.data,
    meta: result.meta
  });
});
var getSalesPlanById2 = catchAsync(async (req, res) => {
  const result = await salesPlanService.getSalesPlanById(req.user, req.params.id);
  sendResponse(res, {
    status: status40.OK,
    success: true,
    message: "Sales plan fetched successfully",
    data: result
  });
});
var createSalesPlan2 = catchAsync(async (req, res) => {
  const result = await salesPlanService.createSalesPlan(req.user, req.body);
  sendResponse(res, {
    status: status40.CREATED,
    success: true,
    message: "Sales plan created successfully",
    data: result
  });
});
var updateSalesPlan2 = catchAsync(async (req, res) => {
  const result = await salesPlanService.updateSalesPlan(req.user, req.params.id, req.body);
  sendResponse(res, {
    status: status40.OK,
    success: true,
    message: "Sales plan updated successfully",
    data: result
  });
});
var updateSalesPlanStatus2 = catchAsync(async (req, res) => {
  const result = await salesPlanService.updateSalesPlanStatus(req.user, req.params.id, req.body);
  sendResponse(res, {
    status: status40.OK,
    success: true,
    message: "Sales plan status updated successfully",
    data: result
  });
});
var getSkuControls2 = catchAsync(async (req, res) => {
  const result = await salesPlanService.getSkuControls(req.user, req.query);
  sendResponse(res, {
    status: status40.OK,
    success: true,
    message: "Sales plan SKU controls fetched successfully",
    data: result
  });
});
var updateSkuControl2 = catchAsync(async (req, res) => {
  const result = await salesPlanService.updateSkuControl(req.user, req.body);
  sendResponse(res, {
    status: status40.OK,
    success: true,
    message: "Sales plan SKU control updated successfully",
    data: result
  });
});
var salesPlanController = {
  getSkuControls: getSkuControls2,
  updateSkuControl: updateSkuControl2,
  getSalesPlans: getSalesPlans2,
  getSalesPlanById: getSalesPlanById2,
  createSalesPlan: createSalesPlan2,
  updateSalesPlan: updateSalesPlan2,
  updateSalesPlanStatus: updateSalesPlanStatus2
};

// src/modules/sales-plan/sales-plan.route.ts
var router16 = Router16();
var planWriters = [
  Role20.SUPER_ADMIN,
  Role20.ADMIN,
  Role20.HEAD_OF_TRADE,
  Role20.REGIONAL_MANAGER,
  Role20.AREA_MANAGER,
  Role20.TERRITORY_OFFICER,
  Role20.BUSINESS_MANAGER,
  Role20.COMPUTER_OPERATOR
];
var skuControlEditors = [
  Role20.SUPER_ADMIN,
  Role20.ADMIN,
  Role20.BUSINESS_MANAGER
];
router16.get("/sku-control", checkAuth(...ALL_ROLES), salesPlanController.getSkuControls);
router16.patch("/sku-control", checkAuth(...skuControlEditors), salesPlanController.updateSkuControl);
router16.post("/sku-control", checkAuth(...skuControlEditors), salesPlanController.updateSkuControl);
router16.get("/", checkAuth(...ALL_ROLES), salesPlanController.getSalesPlans);
router16.get("/:id", checkAuth(...ALL_ROLES), salesPlanController.getSalesPlanById);
router16.post("/", checkAuth(...planWriters), salesPlanController.createSalesPlan);
router16.patch("/:id", checkAuth(...planWriters), salesPlanController.updateSalesPlan);
router16.patch("/:id/status", checkAuth(...planWriters), salesPlanController.updateSalesPlanStatus);
var salesPlanRoutes = router16;

// src/modules/final-submit/final-submit.route.ts
import { Role as Role22 } from "@prisma/client";
import { Router as Router17 } from "express";

// src/modules/final-submit/final-submit.controller.ts
import status42 from "http-status";

// src/modules/final-submit/final-submit.service.ts
import { FinalSubmitStatus, Role as Role21, RouteSubmitState as RouteSubmitState2 } from "@prisma/client";
import status41 from "http-status";
var includePoint2 = {
  distributionPoint: {
    select: { id: true, name: true, code: true, distributionHouseId: true }
  },
  businessDate: { select: { id: true, businessDate: true } }
};
var computeSalesTotals = async (businessDateId, pointId) => {
  const rows = await prisma.byOutletStt.findMany({
    where: { businessDateId, distributionPointId: pointId },
    include: { sttSku: { include: { retailerPrice: true } } }
  });
  const pointPrice = await prisma.retailerPrice.findFirst({
    where: { distributionPointId: pointId },
    orderBy: { updatedAt: "desc" }
  });
  let sttTotal = 0;
  let memoTotal = 0;
  let value = 0;
  for (const row of rows) {
    sttTotal += row.stt;
    memoTotal += row.memo;
    const price = row.sttSku?.retailerPrice?.price ?? pointPrice?.price ?? 0;
    value += row.stt * toFloat(price);
  }
  const routeWise = await prisma.routeWiseStt.findMany({
    where: { businessDateId, distributionPointId: pointId }
  });
  const routeWiseTotal = routeWise.reduce((sum, r) => sum + r.totalStt, 0);
  if (routeWiseTotal > sttTotal) {
    sttTotal = routeWiseTotal;
    if (value === 0 && pointPrice)
      value = sttTotal * toFloat(pointPrice.price);
  }
  return { sttTotal, memoTotal, value, outletEntries: rows.length };
};
var enrich = async (rows) => {
  const result = [];
  for (const row of rows) {
    const totals = await computeSalesTotals(row.businessDateId, row.distributionPointId);
    result.push({ ...row, sttTotal: totals.sttTotal, memoTotal: totals.memoTotal });
  }
  return result;
};
var getFinalSubmits = async (user, query) => {
  const where = {};
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      where.distributionPointId = { in: allowed };
  }
  if (query.businessDateId)
    where.businessDateId = query.businessDateId;
  if (query.status)
    where.status = query.status;
  if (query.date) {
    const parsed = new Date(query.date);
    if (!Number.isNaN(parsed.getTime())) {
      const dayStart = new Date(parsed.toISOString().slice(0, 10));
      where.date = {
        gte: dayStart,
        lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000)
      };
    }
  }
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.finalSubmit.findMany({
      where,
      skip,
      take,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: includePoint2
    }),
    prisma.finalSubmit.count({ where })
  ]);
  return {
    data: await enrich(data),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var getFinalSubmitById = async (user, id) => {
  const row = await prisma.finalSubmit.findUnique({
    where: { id },
    include: includePoint2
  });
  if (!row)
    throw new AppError(status41.NOT_FOUND, "Final submit not found");
  await assertPointAccess(user, row.distributionPointId);
  const [enriched] = await enrich([row]);
  return enriched;
};
var assertAllRoutesSubmitted = async (businessDateId, pointId) => {
  const outlets = await prisma.outlet.findMany({
    where: { distributionPointsId: pointId },
    select: { routeNumber: true, section: true }
  });
  if (outlets.length === 0)
    return;
  const routeKeys = new Map;
  for (const outlet of outlets) {
    const route = toInt(outlet.routeNumber);
    const section = outlet.section || "";
    routeKeys.set(`${route}|${section}`, { route, section });
  }
  const statuses = await prisma.routeSubmitStatus.findMany({
    where: { businessDateId, distributionPointId: pointId }
  });
  const submittedKeys = new Set(statuses.filter((s) => s.status === RouteSubmitState2.SUBMITTED).map((s) => `${s.route}|${s.section}`));
  const pending = [...routeKeys.entries()].filter(([key]) => !submittedKeys.has(key)).map(([, value]) => value);
  if (pending.length > 0) {
    throw new AppError(status41.BAD_REQUEST, `Sob route submitted na — pending route: ${pending.map((r) => `${r.route || ""}${r.section || ""}`).join(", ")}. Age Web Entry theke route final submit korun.`);
  }
};
var createFinalSubmit = async (user, payload) => {
  let businessDate = null;
  if (payload.businessDateId) {
    businessDate = await prisma.businessDate.findUnique({
      where: { id: payload.businessDateId }
    });
  } else if (payload.date) {
    const parsed = new Date(payload.date);
    if (!Number.isNaN(parsed.getTime())) {
      const dayStart = new Date(parsed.toISOString().slice(0, 10));
      businessDate = await prisma.businessDate.findFirst({
        where: {
          businessDate: {
            gte: dayStart,
            lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000)
          }
        }
      });
    }
  }
  if (!businessDate) {
    throw new AppError(status41.NOT_FOUND, "Business date not found");
  }
  const pointId = resolvePointId(user, payload.distributionPointId || payload.pointId);
  const point = await assertPointAccess(user, pointId);
  const section = String(payload.sectionId || payload.section || "A");
  const canBypass = [Role21.BUSINESS_MANAGER, Role21.SUPER_ADMIN, Role21.ADMIN].includes(user.role);
  if (!canBypass) {
    await assertAllRoutesSubmitted(businessDate.id, pointId);
  }
  const totals = await computeSalesTotals(businessDate.id, pointId);
  const value = payload.value !== undefined ? toFloat(payload.value) : totals.value;
  const dateKey = new Date(businessDate.businessDate).toISOString().slice(0, 10).replace(/-/g, "");
  const sttNumber = payload.sttNumber || `FS-${dateKey}-${pointId.slice(0, 8)}-${section}`;
  const autoSttNumber = `AUTO-${dateKey}-${pointId.slice(0, 8)}-${section}`;
  const existing = await prisma.finalSubmit.findUnique({ where: { sttNumber } }) || (!payload.sttNumber ? await prisma.finalSubmit.findUnique({
    where: { sttNumber: autoSttNumber }
  }) : null);
  if (existing) {
    if (existing.status === FinalSubmitStatus.COMPLETED) {
      throw new AppError(status41.BAD_REQUEST, "Ei date+point er final submit already approved/completed");
    }
    const updated = await prisma.finalSubmit.update({
      where: { id: existing.id },
      data: {
        date: businessDate.businessDate,
        point: point.name,
        value,
        status: FinalSubmitStatus.PENDING,
        sectionId: section
      },
      include: includePoint2
    });
    return { ...updated, ...totals };
  }
  const created = await prisma.finalSubmit.create({
    data: {
      date: payload.date ? new Date(payload.date) : businessDate.businessDate,
      point: payload.point || point.name,
      sttNumber,
      value,
      status: FinalSubmitStatus.PENDING,
      businessDateId: businessDate.id,
      sectionId: section,
      distributionPointId: pointId
    },
    include: includePoint2
  });
  return { ...created, ...totals };
};
var assertApprover = async (user, pointId) => {
  if (user.role !== Role21.BUSINESS_MANAGER && user.role !== Role21.SUPER_ADMIN && user.role !== Role21.ADMIN) {
    throw new AppError(status41.FORBIDDEN, "Forbidden access! Only BM / Super Admin / Admin can approve final submit.");
  }
  await assertPointAccess(user, pointId);
};
var approveFinalSubmit = async (user, id) => {
  const row = await prisma.finalSubmit.findUnique({ where: { id } });
  if (!row)
    throw new AppError(status41.NOT_FOUND, "Final submit not found");
  await assertApprover(user, row.distributionPointId);
  const updated = await prisma.finalSubmit.update({
    where: { id },
    data: { status: FinalSubmitStatus.COMPLETED },
    include: includePoint2
  });
  const [enriched] = await enrich([updated]);
  return enriched;
};
var rejectFinalSubmit = async (user, id) => {
  const row = await prisma.finalSubmit.findUnique({ where: { id } });
  if (!row)
    throw new AppError(status41.NOT_FOUND, "Final submit not found");
  await assertApprover(user, row.distributionPointId);
  const updated = await prisma.finalSubmit.update({
    where: { id },
    data: { status: FinalSubmitStatus.PENDING },
    include: includePoint2
  });
  const [enriched] = await enrich([updated]);
  return { ...enriched, rejected: true };
};
var updateFinalSubmitStatus = async (user, id, payload) => {
  const nextStatus = payload.status;
  if (nextStatus !== FinalSubmitStatus.PENDING && nextStatus !== FinalSubmitStatus.COMPLETED) {
    throw new AppError(status41.BAD_REQUEST, "status must be PENDING or COMPLETED");
  }
  if (nextStatus === FinalSubmitStatus.COMPLETED) {
    return approveFinalSubmit(user, id);
  }
  return rejectFinalSubmit(user, id);
};
var finalSubmitService = {
  getFinalSubmits,
  getFinalSubmitById,
  createFinalSubmit,
  approveFinalSubmit,
  rejectFinalSubmit,
  updateFinalSubmitStatus
};

// src/modules/final-submit/final-submit.controller.ts
var getFinalSubmits2 = catchAsync(async (req, res) => {
  const result = await finalSubmitService.getFinalSubmits(req.user, req.query);
  sendResponse(res, {
    status: status42.OK,
    success: true,
    message: "Final submits fetched successfully",
    data: result.data,
    meta: result.meta
  });
});
var getFinalSubmitById2 = catchAsync(async (req, res) => {
  const result = await finalSubmitService.getFinalSubmitById(req.user, req.params.id);
  sendResponse(res, {
    status: status42.OK,
    success: true,
    message: "Final submit fetched successfully",
    data: result
  });
});
var createFinalSubmit2 = catchAsync(async (req, res) => {
  const result = await finalSubmitService.createFinalSubmit(req.user, req.body);
  sendResponse(res, {
    status: status42.CREATED,
    success: true,
    message: "Final submit created successfully",
    data: result
  });
});
var approveFinalSubmit2 = catchAsync(async (req, res) => {
  const result = await finalSubmitService.approveFinalSubmit(req.user, req.params.id);
  sendResponse(res, {
    status: status42.OK,
    success: true,
    message: "Final submit approved successfully",
    data: result
  });
});
var rejectFinalSubmit2 = catchAsync(async (req, res) => {
  const result = await finalSubmitService.rejectFinalSubmit(req.user, req.params.id);
  sendResponse(res, {
    status: status42.OK,
    success: true,
    message: "Final submit rejected and returned to pending",
    data: result
  });
});
var updateFinalSubmitStatus2 = catchAsync(async (req, res) => {
  const result = await finalSubmitService.updateFinalSubmitStatus(req.user, req.params.id, req.body);
  sendResponse(res, {
    status: status42.OK,
    success: true,
    message: "Final submit status updated successfully",
    data: result
  });
});
var completeFinalSubmit = catchAsync(async (req, res) => {
  const result = await finalSubmitService.approveFinalSubmit(req.user, req.params.id);
  sendResponse(res, {
    status: status42.OK,
    success: true,
    message: "Final submit completed successfully",
    data: result
  });
});
var finalSubmitController = {
  getFinalSubmits: getFinalSubmits2,
  getFinalSubmitById: getFinalSubmitById2,
  createFinalSubmit: createFinalSubmit2,
  approveFinalSubmit: approveFinalSubmit2,
  rejectFinalSubmit: rejectFinalSubmit2,
  updateFinalSubmitStatus: updateFinalSubmitStatus2,
  completeFinalSubmit
};

// src/modules/final-submit/final-submit.route.ts
var router17 = Router17();
var submitRoles = [
  Role22.SUPER_ADMIN,
  Role22.ADMIN,
  Role22.HEAD_OF_TRADE,
  Role22.BUSINESS_MANAGER,
  Role22.COMPUTER_OPERATOR,
  Role22.TERRITORY_OFFICER,
  Role22.AREA_MANAGER,
  Role22.FG_SUPERVISOR
];
var approverRoles = [Role22.BUSINESS_MANAGER, Role22.SUPER_ADMIN, Role22.ADMIN];
router17.get("/", checkAuth(...ALL_ROLES), finalSubmitController.getFinalSubmits);
router17.get("/:id", checkAuth(...ALL_ROLES), finalSubmitController.getFinalSubmitById);
router17.post("/", checkAuth(...submitRoles), finalSubmitController.createFinalSubmit);
router17.patch("/:id/approve", checkAuth(...approverRoles), finalSubmitController.approveFinalSubmit);
router17.post("/:id/approve", checkAuth(...approverRoles), finalSubmitController.approveFinalSubmit);
router17.patch("/:id/reject", checkAuth(...approverRoles), finalSubmitController.rejectFinalSubmit);
router17.post("/:id/reject", checkAuth(...approverRoles), finalSubmitController.rejectFinalSubmit);
router17.patch("/:id/status", checkAuth(...approverRoles), finalSubmitController.updateFinalSubmitStatus);
router17.patch("/:id/complete", checkAuth(...approverRoles), finalSubmitController.completeFinalSubmit);
var finalSubmitRoutes = router17;

// src/modules/reports/reports.route.ts
import { Role as Role23 } from "@prisma/client";
import { Router as Router18 } from "express";

// src/modules/reports/reports.controller.ts
import status45 from "http-status";

// src/modules/reports/reports.service.ts
import { SalesPlanSource as SalesPlanSource5 } from "@prisma/client";
import status43 from "http-status";
var csvEscape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
var toCsv = (headers, rows) => [headers.join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join(`
`);
var pointWhere = async (user, query) => {
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    return { distributionPointId: pointId };
  }
  const allowed = await getAllowedPointIds(user);
  return allowed === null ? {} : { distributionPointId: { in: allowed } };
};
var houseWhere = async (user, query) => {
  const houseId = query.distributionHouseId || query.houseId;
  if (houseId) {
    await assertHouseAccess(user, houseId);
    return { distributionHouseId: houseId };
  }
  const allowed = await getAllowedHouseIds(user);
  return allowed === null ? {} : { distributionHouseId: { in: allowed } };
};
var businessDateWhere = async (query) => {
  if (query.businessDateId)
    return { businessDateId: query.businessDateId };
  const single = query.date || query.businessDate;
  if (single) {
    const parsed = new Date(single);
    if (Number.isNaN(parsed.getTime()))
      throw new AppError(status43.BAD_REQUEST, "Invalid date");
    const dayStart = new Date(parsed.toISOString().slice(0, 10));
    const found = await prisma.businessDate.findFirst({
      where: {
        businessDate: {
          gte: dayStart,
          lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000)
        }
      }
    });
    return { businessDateId: found ? found.id : "__no_business_date__" };
  }
  if (query.from || query.to) {
    const range = {};
    if (query.from)
      range.gte = new Date(query.from);
    if (query.to) {
      const to = new Date(query.to);
      range.lt = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    }
    const dates = await prisma.businessDate.findMany({
      where: { businessDate: range },
      select: { id: true }
    });
    return { businessDateId: { in: dates.map((d) => d.id) } };
  }
  return {};
};
var paginate = async (query, fetchPage) => {
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await fetchPage(skip, take);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var getSss = async (user, query) => {
  const where = { ...await businessDateWhere(query) };
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.routeSection = { distributionPointsId: pointId };
    const disabled = await getDisabledSkuIds(pointId, SalesPlanSource5.SSS);
    if (disabled.size)
      where.sttSkuId = { notIn: [...disabled] };
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      where.routeSection = { distributionPointsId: { in: allowed } };
  }
  const result = await paginate(query, async (skip, take) => Promise.all([
    prisma.salesSummaryStatement.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        businessDate: { select: { id: true, businessDate: true } },
        routeSection: {
          select: {
            id: true,
            routeNumber: true,
            distributionPoints: { select: { id: true, name: true } }
          }
        }
      }
    }),
    prisma.salesSummaryStatement.count({ where })
  ]));
  const aggregate = await prisma.salesSummaryStatement.aggregate({
    where,
    _sum: {
      noOfOutlets: true,
      noOfMemos: true,
      totalVolume: true,
      totalValue: true,
      netValue: true,
      discountAmount: true
    }
  });
  return { ...result, totals: aggregate._sum };
};
var getRouteWise = async (user, query, kind) => {
  const where = {
    ...await businessDateWhere(query),
    ...await pointWhere(user, query)
  };
  const routePointId = query.distributionPointId || query.pointId;
  if (routePointId) {
    const disabled = await getDisabledSkuIds(routePointId, kind === "stt" ? SalesPlanSource5.ROUTE_WISE_STT : SalesPlanSource5.ROUTE_WISE_STT_MEMO);
    if (disabled.size)
      where.sttSkuId = { notIn: [...disabled] };
  }
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  if (query.route !== undefined)
    where.route = toInt(query.route);
  const model = kind === "stt" ? prisma.routeWiseStt : prisma.routeWiseMemo;
  const result = await paginate(query, async (skip, take) => Promise.all([
    model.findMany({
      where,
      skip,
      take,
      orderBy: [{ route: "asc" }],
      include: {
        sttSku: {
          select: {
            id: true,
            name: true,
            code: true,
            brand: { select: { id: true, name: true } }
          }
        },
        businessDate: { select: { id: true, businessDate: true } },
        distributionPoints: { select: { id: true, name: true } }
      }
    }),
    model.count({ where })
  ]));
  const aggregate = await model.aggregate({
    where,
    _sum: kind === "stt" ? { totalStt: true } : { target: true, successfulCall: true }
  });
  return { ...result, totals: aggregate._sum };
};
var getByOutlet = async (user, query, view) => {
  const where = {
    ...await businessDateWhere(query),
    ...await pointWhere(user, query)
  };
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  if (query.search) {
    where.OR = [
      { retailerName: { contains: String(query.search), mode: "insensitive" } },
      { retailerCode: { contains: String(query.search), mode: "insensitive" } }
    ];
  }
  let rows = await prisma.byOutletStt.findMany({
    where,
    orderBy: { retailerName: "asc" },
    include: {
      sttSku: { select: { id: true, name: true, code: true } },
      businessDate: { select: { id: true, businessDate: true } },
      distributionPoint: { select: { id: true, name: true } }
    }
  });
  const outlets = await prisma.outlet.findMany({
    where: { prismID: { in: rows.map((r) => r.retailerCode) } },
    select: { prismID: true, routeNumber: true, section: true }
  });
  const outletMap = new Map(outlets.map((o) => [o.prismID, o]));
  rows = rows.map((r) => ({
    ...r,
    route: outletMap.get(r.retailerCode)?.routeNumber || null,
    section: outletMap.get(r.retailerCode)?.section || null
  }));
  if (query.route !== undefined || query.routeNumber !== undefined) {
    const route = String(query.route ?? query.routeNumber);
    rows = rows.filter((r) => String(r.route) === route);
  }
  if (query.section) {
    rows = rows.filter((r) => r.section === String(query.section));
  }
  const totals = {
    totalStt: rows.reduce((s, r) => s + r.stt, 0),
    totalMemo: rows.reduce((s, r) => s + r.memo, 0),
    outlets: rows.length
  };
  const { page, limit, skip, take } = getPagination(query);
  const pageRows = rows.slice(skip, skip + take).map((r) => {
    if (view === "stt") {
      const { memo, ...rest } = r;
      return rest;
    }
    if (view === "memo") {
      const { stt, total, ...rest } = r;
      return rest;
    }
    return r;
  });
  return {
    data: pageRows,
    totals,
    meta: {
      page,
      limit,
      total: rows.length,
      totalPages: Math.ceil(rows.length / limit) || 1
    }
  };
};
var getDsRrs = async (_user, query) => {
  const where = {};
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from)
      where.createdAt.gte = new Date(query.from);
    if (query.to)
      where.createdAt.lt = new Date(new Date(query.to).getTime() + 24 * 60 * 60 * 1000);
  }
  const result = await paginate(query, async (skip, take) => Promise.all([
    prisma.dsrrsReport.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" }
    }),
    prisma.dsrrsReport.count({ where })
  ]));
  const aggregate = await prisma.dsrrsReport.aggregate({
    where,
    _sum: {
      issue: true,
      return: true,
      totalStt: true,
      memo: true,
      amountTaka: true
    }
  });
  return { ...result, totals: aggregate._sum };
};
var createDsRrs = async (_user, payload) => {
  if (!payload.sttSkuId)
    throw new AppError(status43.BAD_REQUEST, "sttSkuId is required");
  const sku = await prisma.sttSku.findUnique({
    where: { id: payload.sttSkuId }
  });
  if (!sku)
    throw new AppError(status43.BAD_REQUEST, "Invalid sttSkuId");
  const intFields = [
    "issue",
    "return",
    "totalStt",
    "memo",
    "platinum",
    "gold",
    "silver",
    "rcc",
    "trc",
    "bcc",
    "gt",
    "manufacturingFault",
    "marketingFault"
  ];
  const data = { sttSkuId: payload.sttSkuId };
  for (const field of intFields)
    data[field] = toInt(payload[field]);
  data.amountTaka = toFloat(payload.amountTaka);
  return prisma.dsrrsReport.create({ data });
};
var getAdsRows = async (user, query) => {
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if (query.from && Number.isNaN(from?.getTime()) || query.to && Number.isNaN(to?.getTime())) {
    throw new AppError(status43.BAD_REQUEST, "Invalid from/to date");
  }
  const days = from && to ? Math.max(1, Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)) + 1) : toInt(query.days, 30) || 30;
  const where = {
    ...await businessDateWhere(query),
    ...await pointWhere(user, query)
  };
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  if (query.route !== undefined)
    where.route = toInt(query.route);
  const rows = await prisma.routeWiseStt.findMany({
    where,
    include: {
      sttSku: { select: { id: true, name: true, code: true } },
      distributionPoints: { select: { id: true, name: true } }
    }
  });
  const groups = new Map;
  for (const row of rows) {
    const key = `${row.distributionPointId}|${row.route}|${row.sttSkuId}`;
    const group = groups.get(key) || {
      distributionPointId: row.distributionPointId,
      point: row.distributionPoints?.name || row.point,
      route: row.route,
      sttSkuId: row.sttSkuId,
      sku: row.sttSku?.name || "",
      skuCode: row.sttSku?.code || "",
      totalStt: 0
    };
    group.totalStt += row.totalStt;
    groups.set(key, group);
  }
  const data = [...groups.values()].map((g) => ({
    ...g,
    days,
    ads: Number((g.totalStt / days).toFixed(2))
  }));
  return { data, days, from: query.from || null, to: query.to || null };
};
var getAdsCsv = async (user, query) => {
  const { data } = await getAdsRows(user, query);
  return toCsv(["Point", "Route", "SKU", "SKU Code", "Total STT", "Days", "ADS"], data.map((r) => [r.point, r.route, r.sku, r.skuCode, r.totalStt, r.days, r.ads]));
};
var getSttCsv = async (user, query) => {
  const where = {
    ...await businessDateWhere(query),
    ...await pointWhere(user, query)
  };
  if (query.sttSkuId)
    where.sttSkuId = query.sttSkuId;
  const rows = await prisma.routeWiseStt.findMany({
    where,
    orderBy: [{ route: "asc" }],
    include: {
      sttSku: { select: { name: true, code: true } },
      businessDate: { select: { businessDate: true } },
      distributionPoints: { select: { name: true } }
    }
  });
  return toCsv(["Date", "Region", "Area", "Territory", "House", "Point", "Route", "SKU", "SKU Code", "Total STT"], rows.map((r) => [
    r.businessDate?.businessDate?.toISOString?.().slice(0, 10) || "",
    r.region,
    r.area,
    r.territory,
    r.house,
    r.distributionPoints?.name || r.point,
    r.route,
    r.sttSku?.name || "",
    r.sttSku?.code || "",
    r.totalStt
  ]));
};
var getBrandWiseSales = async (user, query) => {
  const where = {
    ...await businessDateWhere(query),
    ...await pointWhere(user, query)
  };
  const rows = await prisma.routeWiseStt.findMany({
    where,
    include: {
      sttSku: {
        select: {
          name: true,
          brand: { select: { id: true, name: true } },
          family: { select: { id: true, name: true } },
          segment: { select: { id: true, name: true } }
        }
      }
    }
  });
  const groups = new Map;
  for (const row of rows) {
    const brand = row.sttSku?.brand;
    const key = brand?.id || "unknown";
    const group = groups.get(key) || {
      brandId: brand?.id || null,
      brand: brand?.name || "Unknown",
      family: row.sttSku?.family?.name || "",
      segment: row.sttSku?.segment?.name || "",
      totalStt: 0
    };
    group.totalStt += row.totalStt;
    groups.set(key, group);
  }
  const data = [...groups.values()].sort((a, b) => b.totalStt - a.totalStt);
  return { data, totals: { totalStt: data.reduce((s, r) => s + r.totalStt, 0) } };
};
var getRetailerCount = async (user, query) => {
  const where = {};
  const pointId = query.distributionPointId || query.pointId;
  if (pointId) {
    await assertPointAccess(user, pointId);
    where.distributionPointsId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      where.distributionPointsId = { in: allowed };
  }
  const outlets = await prisma.outlet.findMany({
    where,
    select: { channel: true, subChannel: true, section: true, routeNumber: true, point: true }
  });
  const groupBy = (field) => {
    const map = new Map;
    for (const o of outlets)
      map.set(o[field] || "", (map.get(o[field] || "") || 0) + 1);
    return [...map.entries()].map(([name, count]) => ({ name, count }));
  };
  return {
    totalOutlets: outlets.length,
    byChannel: groupBy("channel"),
    bySubChannel: groupBy("subChannel"),
    bySection: groupBy("section"),
    byRoute: groupBy("routeNumber"),
    byPoint: groupBy("point")
  };
};
var getStockMovement = async (_user, query) => {
  const where = { ...await businessDateWhere(query) };
  if (query.stockManagementSkuId)
    where.stockManagementSkuId = query.stockManagementSkuId;
  const rows = await prisma.stockManagement.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      stockManagementSku: { select: { id: true, name: true, code: true } },
      businessDate: { select: { businessDate: true } }
    }
  });
  return {
    data: rows,
    totals: {
      skuOpening: rows.reduce((s, r) => s + r.skuOpening, 0),
      shipment: rows.reduce((s, r) => s + r.shipment, 0),
      igt: rows.reduce((s, r) => s + r.igt, 0),
      stt: rows.reduce((s, r) => s + r.stt, 0),
      closing: rows.reduce((s, r) => s + r.closing, 0)
    }
  };
};
var getClosingStock = async (user, query) => {
  const movement = await getStockMovement(user, query);
  const allowed = await getAllowedPointIds(user);
  const ownWhere = {};
  if (allowed !== null)
    ownWhere.distributionPointId = { in: allowed };
  const ownPoint = await prisma.ownPointDistribution.findMany({
    where: ownWhere,
    include: {
      distributionPoints: { select: { id: true, name: true } },
      sttSku: { select: { id: true, name: true, code: true } }
    }
  });
  return {
    stockManagementClosing: movement.totals.closing,
    stockManagement: movement.data,
    ownPoint,
    ownPointTotal: ownPoint.reduce((s, r) => s + r.pointOnHandStock, 0)
  };
};
var getSalesPlanVsStt = async (user, query) => {
  const pointId = query.distributionPointId || query.pointId;
  const planWhere = { status: "ACTIVE" };
  const sttWhere = { ...await businessDateWhere(query) };
  if (pointId) {
    await assertPointAccess(user, pointId);
    planWhere.pointId = pointId;
    sttWhere.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null) {
      planWhere.pointId = { in: allowed };
      sttWhere.distributionPointId = { in: allowed };
    }
  }
  const [plans, routeWise] = await Promise.all([
    prisma.salesPlan.findMany({ where: planWhere }),
    prisma.routeWiseStt.findMany({ where: sttWhere })
  ]);
  const skuIds = [...new Set([...plans.map((p) => p.sttSkuId), ...routeWise.map((r) => r.sttSkuId)])];
  const skus = await prisma.sttSku.findMany({
    where: { id: { in: skuIds } },
    select: { id: true, name: true, code: true }
  });
  const skuMap = new Map(skus.map((s) => [s.id, s]));
  const groups = new Map;
  for (const plan of plans) {
    const key = `${plan.pointId}|${plan.sttSkuId}`;
    const group = groups.get(key) || {
      pointId: plan.pointId,
      sttSkuId: plan.sttSkuId,
      sku: skuMap.get(plan.sttSkuId)?.name || "",
      planCount: 0,
      totalStt: 0
    };
    group.planCount += 1;
    groups.set(key, group);
  }
  for (const row of routeWise) {
    const key = `${row.distributionPointId}|${row.sttSkuId}`;
    const group = groups.get(key) || {
      pointId: row.distributionPointId,
      sttSkuId: row.sttSkuId,
      sku: skuMap.get(row.sttSkuId)?.name || "",
      planCount: 0,
      totalStt: 0
    };
    group.totalStt += row.totalStt;
    groups.set(key, group);
  }
  return {
    data: [...groups.values()],
    note: "Schema te SalesPlan e plan quantity field nai, tai planCount (active plan songkhya) vs totalStt dekhano hoyeche"
  };
};
var getPriceBook = async (user, query) => {
  const pointId = query.distributionPointId || query.pointId;
  const retailerWhere = {};
  if (pointId) {
    await assertPointAccess(user, pointId);
    retailerWhere.distributionPointId = pointId;
  } else {
    const allowed = await getAllowedPointIds(user);
    if (allowed !== null)
      retailerWhere.distributionPointId = { in: allowed };
  }
  const [retailerPrices, distributorPrices] = await Promise.all([
    prisma.retailerPrice.findMany({
      where: retailerWhere,
      include: {
        distributionPoint: { select: { id: true, name: true } },
        sttSkus: { select: { id: true, name: true, code: true } }
      }
    }),
    prisma.distributorPrice.findMany({
      include: { ShipmentSku: { select: { id: true, name: true, code: true } } }
    })
  ]);
  return { retailerPrices, distributorPrices };
};
var getSalesTrend = async (user, query) => {
  const where = {
    ...await businessDateWhere(query),
    ...await pointWhere(user, query)
  };
  const rows = await prisma.routeWiseStt.findMany({
    where,
    include: { businessDate: { select: { businessDate: true } } }
  });
  const groups = new Map;
  for (const row of rows) {
    const dateKey = row.businessDate?.businessDate?.toISOString?.().slice(0, 10) || row.businessDateId;
    const group = groups.get(dateKey) || { date: dateKey, totalStt: 0 };
    group.totalStt += row.totalStt;
    groups.set(dateKey, group);
  }
  return { data: [...groups.values()].sort((a, b) => a.date.localeCompare(b.date)) };
};
var getDataEntryStatus = async (user, query) => {
  const dateWhere = await businessDateWhere(query);
  const pointFilter = await pointWhere(user, query);
  const [routeStatuses, finalSubmits] = await Promise.all([
    prisma.routeSubmitStatus.findMany({
      where: { ...dateWhere, ...pointFilter },
      include: { distributionPoint: { select: { id: true, name: true } } }
    }),
    prisma.finalSubmit.findMany({
      where: { ...dateWhere, ...pointFilter },
      include: { distributionPoint: { select: { id: true, name: true } } }
    })
  ]);
  return {
    routeStatuses,
    finalSubmits,
    summary: {
      routesPending: routeStatuses.filter((r) => r.status === "PENDING").length,
      routesSubmitted: routeStatuses.filter((r) => r.status === "SUBMITTED").length,
      finalSubmitPending: finalSubmits.filter((r) => r.status === "PENDING").length,
      finalSubmitCompleted: finalSubmits.filter((r) => r.status === "COMPLETED").length
    }
  };
};
var getShipmentReport = async (user, query, summaryOnly) => {
  const where = { ...await houseWhere(user, query) };
  if (query.from || query.to) {
    where.targetDate = {};
    if (query.from)
      where.targetDate.gte = new Date(query.from);
    if (query.to)
      where.targetDate.lt = new Date(new Date(query.to).getTime() + 24 * 60 * 60 * 1000);
  }
  if (query.shipmentSkuId)
    where.shipmentSkuId = query.shipmentSkuId;
  const rows = await prisma.shipmentOrder.findMany({
    where,
    orderBy: { targetDate: "desc" },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true } },
      distributionHouse: { select: { id: true, name: true } },
      distributorPrices: { select: { price: true } }
    }
  });
  const enriched = rows.map((r) => ({
    ...r,
    value: r.quantity * toFloat(r.distributorPrices?.[0]?.price)
  }));
  const totals = {
    totalQuantity: enriched.reduce((s, r) => s + r.quantity, 0),
    totalValue: enriched.reduce((s, r) => s + r.value, 0),
    orders: enriched.length
  };
  if (summaryOnly) {
    const groups = new Map;
    for (const row of enriched) {
      const key = row.shipmentSkuId;
      const group = groups.get(key) || {
        shipmentSkuId: key,
        sku: row.shipmentSku?.name || "",
        totalQuantity: 0,
        totalValue: 0
      };
      group.totalQuantity += row.quantity;
      group.totalValue += row.value;
      groups.set(key, group);
    }
    return { data: [...groups.values()], totals };
  }
  return { data: enriched, totals };
};
var getIgtReport = async (user, query, summaryOnly) => {
  const where = { ...await houseWhere(user, query) };
  if (query.status)
    where.PendingTransfer = query.status;
  const rows = await prisma.addNewIgt.findMany({
    where,
    include: { distributionHouse: { select: { id: true, name: true } } }
  });
  const totals = {
    totalAvailableAmount: rows.reduce((s, r) => s + r.AvailableAmount, 0),
    pending: rows.filter((r) => r.PendingTransfer === "PENDING").length,
    noPending: rows.filter((r) => r.PendingTransfer === "NO_PENDING").length
  };
  if (summaryOnly) {
    const groups = new Map;
    for (const row of rows) {
      const group = groups.get(row.distributionHouseId) || {
        distributionHouseId: row.distributionHouseId,
        house: row.distributionHouse?.name || "",
        totalAvailableAmount: 0,
        pending: 0
      };
      group.totalAvailableAmount += row.AvailableAmount;
      if (row.PendingTransfer === "PENDING")
        group.pending += 1;
      groups.set(row.distributionHouseId, group);
    }
    return { data: [...groups.values()], totals };
  }
  return { data: rows, totals };
};
var getSalesStock = async (user, query, summaryOnly) => {
  const [byOutlet, stock] = await Promise.all([
    getByOutlet(user, { ...query, limit: 100 }, "all"),
    getStockMovement(user, query)
  ]);
  if (summaryOnly) {
    return {
      sales: byOutlet.totals,
      stock: stock.totals
    };
  }
  return { sales: byOutlet, stock };
};
var reportsService = {
  getSss,
  getRouteWiseStt: (user, query) => getRouteWise(user, query, "stt"),
  getRouteWiseMemo: (user, query) => getRouteWise(user, query, "memo"),
  getByOutlet: (user, query) => getByOutlet(user, query, "all"),
  getByOutletStt: (user, query) => getByOutlet(user, query, "stt"),
  getByOutletMemo: (user, query) => getByOutlet(user, query, "memo"),
  getDsRrs,
  createDsRrs,
  getAdsRows,
  getAdsCsv,
  getSttCsv,
  getBrandWiseSales,
  getRetailerCount,
  getStockMovement,
  getClosingStock,
  getSalesPlanVsStt,
  getPriceBook,
  getSalesTrend,
  getDataEntryStatus,
  getShipmentDetails: (user, query) => getShipmentReport(user, query, false),
  getShipmentSummary: (user, query) => getShipmentReport(user, query, true),
  getIgtDetails: (user, query) => getIgtReport(user, query, false),
  getIgtSummary: (user, query) => getIgtReport(user, query, true),
  getSalesStockDetails: (user, query) => getSalesStock(user, query, false),
  getSalesStockSummary: (user, query) => getSalesStock(user, query, true)
};

// src/modules/qc/qc.service.ts
import status44 from "http-status";
var db = prisma;
var parseDate = (value, fallbackToday = false) => {
  if (!value) {
    if (!fallbackToday)
      throw new AppError(status44.BAD_REQUEST, "date is required");
    const today = new Date;
    return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  }
  const key = String(value).slice(0, 10);
  const parsed = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== key) {
    throw new AppError(status44.BAD_REQUEST, `Invalid date: ${value}`);
  }
  return parsed;
};
var dateKey = (date) => date.toISOString().slice(0, 10);
var varianceOf = (actual, expected) => {
  const variance = Number((actual - expected).toFixed(2));
  return {
    variance,
    variancePercent: expected !== 0 ? Number((variance / expected * 100).toFixed(2)) : null,
    status: variance === 0 ? "MATCH" : variance < 0 ? "SHORT" : "EXCESS"
  };
};
var pointFilter = async (user, query) => {
  const pointId = query.pointId || query.distributionPointId;
  if (pointId) {
    const point = await assertPointAccess(user, pointId);
    return { pointId, point, where: { pointId } };
  }
  const allowed = await getAllowedPointIds(user);
  return {
    pointId: null,
    point: null,
    where: allowed === null ? {} : { pointId: { in: allowed } }
  };
};
var pointNames = async (pointIds) => {
  const ids = [...new Set(pointIds.filter(Boolean))];
  if (!ids.length)
    return new Map;
  const points = await prisma.distributionPoints.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, code: true, distributionHouseId: true }
  });
  return new Map(points.map((p) => [p.id, p]));
};
var skuNames = async (skuIds) => {
  const ids = [...new Set(skuIds.filter(Boolean))];
  const map = new Map;
  if (!ids.length)
    return map;
  const [sttSkus, shipmentSkus] = await Promise.all([
    prisma.sttSku.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        code: true,
        packSize: true,
        family: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } }
      }
    }),
    prisma.shipmentSku.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, code: true, packSize: true }
    })
  ]);
  for (const sku of shipmentSkus)
    map.set(sku.id, { ...sku, skuType: "SHIPMENT_SKU", family: null, brand: null });
  for (const sku of sttSkus)
    map.set(sku.id, { ...sku, skuType: "STT_SKU" });
  return map;
};
var assertSkuExists = async (skuId) => {
  if (!skuId)
    throw new AppError(status44.BAD_REQUEST, "skuId is required");
  const [sttSku, shipmentSku] = await Promise.all([
    prisma.sttSku.findUnique({ where: { id: skuId }, select: { id: true, name: true } }),
    prisma.shipmentSku.findUnique({
      where: { id: skuId },
      select: { id: true, name: true }
    })
  ]);
  const sku = sttSku || shipmentSku;
  if (!sku)
    throw new AppError(status44.BAD_REQUEST, `Invalid skuId: ${skuId}`);
  return sku;
};
var assertQty = (value, field) => {
  if (value === undefined || value === null || value === "")
    return 0;
  const qty = toFloat(value, Number.NaN);
  if (!Number.isFinite(qty) || qty < 0) {
    throw new AppError(status44.BAD_REQUEST, `${field} must be a number >= 0`);
  }
  return qty;
};
var getShipmentOrderChecks = async (user, query) => {
  const date = parseDate(query.date, true);
  const { pointId, point, where } = await pointFilter(user, query);
  const rows = await db.qcShipmentOrder.findMany({
    where: { ...where, date },
    orderBy: [{ pointId: "asc" }, { createdAt: "asc" }]
  });
  const systemOrders = pointId && point ? await prisma.shipmentOrder.findMany({
    where: {
      distributionHouseId: point.distributionHouseId,
      targetDate: date
    },
    include: {
      shipmentSku: { select: { id: true, name: true, code: true, packSize: true } }
    }
  }) : [];
  const systemBySku = new Map(systemOrders.map((o) => [o.shipmentSkuId, o]));
  const [points, skus] = await Promise.all([
    pointNames(rows.map((r) => r.pointId)),
    skuNames([
      ...rows.map((r) => r.skuId),
      ...systemOrders.map((o) => o.shipmentSkuId)
    ])
  ]);
  const data = rows.map((row) => {
    const systemOrderQty = systemBySku.get(row.skuId)?.quantity ?? null;
    const orderQty = row.orderQty || systemOrderQty || 0;
    return {
      id: row.id,
      pointId: row.pointId,
      point: points.get(row.pointId)?.name || "",
      date: dateKey(row.date),
      skuId: row.skuId,
      sku: skus.get(row.skuId)?.name || "",
      skuCode: skus.get(row.skuId)?.code || "",
      systemOrderQty,
      orderQty,
      receivedQty: row.receivedQty,
      ...varianceOf(row.receivedQty, orderQty),
      remarks: row.remarks,
      enteredById: row.enteredById,
      updatedAt: row.updatedAt
    };
  });
  if (pointId) {
    const checkedSkuIds = new Set(rows.map((r) => r.skuId));
    for (const order of systemOrders) {
      if (checkedSkuIds.has(order.shipmentSkuId))
        continue;
      data.push({
        id: null,
        pointId,
        point: point?.name || "",
        date: dateKey(date),
        skuId: order.shipmentSkuId,
        sku: order.shipmentSku?.name || "",
        skuCode: order.shipmentSku?.code || "",
        systemOrderQty: order.quantity,
        orderQty: order.quantity,
        receivedQty: null,
        variance: null,
        variancePercent: null,
        status: "NOT_CHECKED",
        remarks: null,
        enteredById: null,
        updatedAt: null
      });
    }
  }
  const checked = data.filter((d) => d.receivedQty !== null);
  const totalOrderQty = checked.reduce((s, d) => s + d.orderQty, 0);
  const totalReceivedQty = checked.reduce((s, d) => s + (d.receivedQty || 0), 0);
  return {
    date: dateKey(date),
    pointId,
    data,
    totals: {
      totalSku: data.length,
      checkedSku: checked.length,
      notCheckedSku: data.length - checked.length,
      totalOrderQty,
      totalReceivedQty,
      ...varianceOf(totalReceivedQty, totalOrderQty)
    }
  };
};
var upsertShipmentOrderCheck = async (user, payload) => {
  const entries = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results = [];
  for (const entry of entries) {
    const pointId = resolvePointId(user, entry.pointId || entry.distributionPointId || payload.pointId || payload.distributionPointId);
    await assertPointAccess(user, pointId);
    const date = parseDate(entry.date || payload.date);
    const skuId = entry.skuId || entry.sttSkuId || entry.shipmentSkuId;
    const sku = await assertSkuExists(skuId);
    const orderQty = assertQty(entry.orderQty, "orderQty");
    const receivedQty = assertQty(entry.receivedQty, "receivedQty");
    const before = await db.qcShipmentOrder.findUnique({
      where: { pointId_date_skuId: { pointId, date, skuId } }
    });
    const saved = await db.qcShipmentOrder.upsert({
      where: { pointId_date_skuId: { pointId, date, skuId } },
      create: {
        pointId,
        date,
        skuId,
        orderQty,
        receivedQty,
        remarks: entry.remarks ? String(entry.remarks) : null,
        enteredById: user.id
      },
      update: {
        orderQty,
        receivedQty,
        remarks: entry.remarks !== undefined ? String(entry.remarks || "") || null : undefined,
        enteredById: user.id
      }
    });
    await writeAuditLog(user, {
      action: before ? "QC_SHIPMENT_ORDER_UPDATE" : "QC_SHIPMENT_ORDER_CREATE",
      module: "QC",
      entity: "QcShipmentOrder",
      entityId: saved.id,
      pointId,
      details: {
        date: dateKey(date),
        skuId,
        skuName: sku.name,
        before: before ? { orderQty: before.orderQty, receivedQty: before.receivedQty } : null,
        after: { orderQty, receivedQty }
      }
    });
    results.push({
      ...saved,
      date: dateKey(saved.date),
      sku: sku.name,
      ...varianceOf(receivedQty, orderQty)
    });
  }
  return results.length === 1 ? results[0] : results;
};
var getDataEntries = async (user, query) => {
  const date = parseDate(query.date, true);
  const { pointId, where } = await pointFilter(user, query);
  const filter = { ...where, date };
  if (query.routeId !== undefined)
    filter.routeId = String(query.routeId);
  if (query.skuId)
    filter.skuId = query.skuId;
  const rows = await db.qcEntry.findMany({
    where: filter,
    orderBy: [{ pointId: "asc" }, { routeId: "asc" }, { createdAt: "asc" }]
  });
  const [points, skus] = await Promise.all([
    pointNames(rows.map((r) => r.pointId)),
    skuNames(rows.map((r) => r.skuId))
  ]);
  const data = rows.map((row) => ({
    ...row,
    date: dateKey(row.date),
    point: points.get(row.pointId)?.name || "",
    sku: skus.get(row.skuId)?.name || "",
    skuCode: skus.get(row.skuId)?.code || ""
  }));
  return {
    date: dateKey(date),
    pointId,
    data,
    totals: {
      totalEntries: data.length,
      totalSalesQty: data.reduce((s, d) => s + d.salesQty, 0),
      totalStockQty: data.reduce((s, d) => s + d.stockQty, 0),
      totalMemoQty: data.reduce((s, d) => s + d.memoQty, 0)
    }
  };
};
var upsertDataEntry = async (user, payload) => {
  const entries = Array.isArray(payload.entries) ? payload.entries : [payload];
  const results = [];
  for (const entry of entries) {
    const pointId = resolvePointId(user, entry.pointId || entry.distributionPointId || payload.pointId || payload.distributionPointId);
    await assertPointAccess(user, pointId);
    const date = parseDate(entry.date || payload.date);
    const routeId = String(entry.routeId ?? entry.route ?? payload.routeId ?? "");
    const skuId = entry.skuId || entry.sttSkuId || entry.shipmentSkuId;
    const sku = await assertSkuExists(skuId);
    const salesQty = assertQty(entry.salesQty, "salesQty");
    const stockQty = assertQty(entry.stockQty, "stockQty");
    const memoQty = assertQty(entry.memoQty, "memoQty");
    const before = await db.qcEntry.findUnique({
      where: { pointId_date_routeId_skuId: { pointId, date, routeId, skuId } }
    });
    const saved = await db.qcEntry.upsert({
      where: { pointId_date_routeId_skuId: { pointId, date, routeId, skuId } },
      create: {
        pointId,
        date,
        routeId,
        skuId,
        salesQty,
        stockQty,
        memoQty,
        remarks: entry.remarks ? String(entry.remarks) : null,
        enteredById: user.id
      },
      update: {
        salesQty,
        stockQty,
        memoQty,
        remarks: entry.remarks !== undefined ? String(entry.remarks || "") || null : undefined,
        enteredById: user.id
      }
    });
    await writeAuditLog(user, {
      action: before ? "QC_DATA_ENTRY_UPDATE" : "QC_DATA_ENTRY_CREATE",
      module: "QC",
      entity: "QcEntry",
      entityId: saved.id,
      pointId,
      details: {
        date: dateKey(date),
        routeId,
        skuId,
        skuName: sku.name,
        before: before ? {
          salesQty: before.salesQty,
          stockQty: before.stockQty,
          memoQty: before.memoQty
        } : null,
        after: { salesQty, stockQty, memoQty }
      }
    });
    results.push({ ...saved, date: dateKey(saved.date), sku: sku.name });
  }
  return results.length === 1 ? results[0] : results;
};
var getSalesStock2 = async (user, query) => {
  const date = parseDate(query.date, true);
  const { pointId, where } = await pointFilter(user, query);
  const allowedPointIds = pointId ? [pointId] : where.pointId?.in || null;
  const businessDate = await prisma.businessDate.findFirst({
    where: {
      businessDate: {
        gte: date,
        lt: new Date(date.getTime() + 24 * 60 * 60 * 1000)
      }
    },
    select: { id: true }
  });
  const [qcRows, systemSales, systemStock] = await Promise.all([
    db.qcEntry.findMany({ where: { ...where, date } }),
    businessDate ? prisma.byOutletStt.findMany({
      where: {
        businessDateId: businessDate.id,
        ...allowedPointIds ? { distributionPointId: { in: allowedPointIds } } : {}
      },
      select: { sttSkuId: true, stt: true, memo: true }
    }) : Promise.resolve([]),
    prisma.ownPointDistribution.findMany({
      where: allowedPointIds ? { distributionPointId: { in: allowedPointIds } } : {},
      select: { sttSkuId: true, pointOnHandStock: true }
    })
  ]);
  const groups = new Map;
  const groupOf = (skuId) => {
    const group = groups.get(skuId) || {
      skuId,
      systemSalesQty: 0,
      qcSalesQty: 0,
      systemStockQty: 0,
      qcStockQty: 0,
      systemMemoQty: 0,
      qcMemoQty: 0
    };
    groups.set(skuId, group);
    return group;
  };
  for (const row of qcRows) {
    const group = groupOf(row.skuId);
    group.qcSalesQty += row.salesQty;
    group.qcStockQty += row.stockQty;
    group.qcMemoQty += row.memoQty;
  }
  for (const row of systemSales) {
    const group = groupOf(row.sttSkuId);
    group.systemSalesQty += row.stt;
    group.systemMemoQty += row.memo;
  }
  for (const row of systemStock) {
    groupOf(row.sttSkuId).systemStockQty += row.pointOnHandStock;
  }
  const skus = await skuNames([...groups.keys()]);
  const data = [...groups.values()].map((group) => {
    const sales = varianceOf(group.qcSalesQty, group.systemSalesQty);
    const stock = varianceOf(group.qcStockQty, group.systemStockQty);
    const memo = varianceOf(group.qcMemoQty, group.systemMemoQty);
    return {
      ...group,
      sku: skus.get(group.skuId)?.name || "",
      skuCode: skus.get(group.skuId)?.code || "",
      family: skus.get(group.skuId)?.family?.name || "",
      salesVariance: sales.variance,
      salesVariancePercent: sales.variancePercent,
      stockVariance: stock.variance,
      stockVariancePercent: stock.variancePercent,
      memoVariance: memo.variance,
      memoVariancePercent: memo.variancePercent,
      status: sales.variance === 0 && stock.variance === 0 && memo.variance === 0 ? "MATCH" : "VARIANCE"
    };
  }).sort((a, b) => a.sku.localeCompare(b.sku));
  const sum = (field) => data.reduce((s, d) => s + d[field], 0);
  return {
    date: dateKey(date),
    pointId,
    data,
    totals: {
      totalSku: data.length,
      matchSku: data.filter((d) => d.status === "MATCH").length,
      varianceSku: data.filter((d) => d.status === "VARIANCE").length,
      systemSalesQty: sum("systemSalesQty"),
      qcSalesQty: sum("qcSalesQty"),
      salesVariance: sum("salesVariance"),
      systemStockQty: sum("systemStockQty"),
      qcStockQty: sum("qcStockQty"),
      stockVariance: sum("stockVariance"),
      systemMemoQty: sum("systemMemoQty"),
      qcMemoQty: sum("qcMemoQty"),
      memoVariance: sum("memoVariance")
    },
    note: "System sales/memo ByOutletStt (business date) theke, system stock OwnPointDistribution on-hand theke neowa"
  };
};
var getSummary3 = async (user, query) => {
  const today = parseDate(null, true);
  const from = query.from ? parseDate(query.from) : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const to = query.to ? parseDate(query.to) : today;
  if (to < from)
    throw new AppError(status44.BAD_REQUEST, "to date from er age hote parbe na");
  const { pointId, where } = await pointFilter(user, query);
  const dateWhere = { date: { gte: from, lte: to } };
  const [shipmentRows, entryRows] = await Promise.all([
    db.qcShipmentOrder.findMany({ where: { ...where, ...dateWhere } }),
    db.qcEntry.findMany({ where: { ...where, ...dateWhere } })
  ]);
  const totalOrderQty = shipmentRows.reduce((s, r) => s + r.orderQty, 0);
  const totalReceivedQty = shipmentRows.reduce((s, r) => s + r.receivedQty, 0);
  const shipmentVariance = varianceOf(totalReceivedQty, totalOrderQty);
  const points = await pointNames([
    ...shipmentRows.map((r) => r.pointId),
    ...entryRows.map((r) => r.pointId)
  ]);
  const byPointMap = new Map;
  const pointGroup = (pid) => {
    const group = byPointMap.get(pid) || {
      pointId: pid,
      point: points.get(pid)?.name || "",
      orderQty: 0,
      receivedQty: 0,
      salesQty: 0,
      stockQty: 0,
      memoQty: 0,
      shipmentChecks: 0,
      dataEntries: 0
    };
    byPointMap.set(pid, group);
    return group;
  };
  for (const row of shipmentRows) {
    const group = pointGroup(row.pointId);
    group.orderQty += row.orderQty;
    group.receivedQty += row.receivedQty;
    group.shipmentChecks += 1;
  }
  for (const row of entryRows) {
    const group = pointGroup(row.pointId);
    group.salesQty += row.salesQty;
    group.stockQty += row.stockQty;
    group.memoQty += row.memoQty;
    group.dataEntries += 1;
  }
  const byPoint = [...byPointMap.values()].map((group) => ({
    ...group,
    ...varianceOf(group.receivedQty, group.orderQty)
  }));
  return {
    from: dateKey(from),
    to: dateKey(to),
    pointId,
    totals: {
      shipmentChecks: shipmentRows.length,
      dataEntries: entryRows.length,
      totalOrderQty,
      totalReceivedQty,
      variance: shipmentVariance.variance,
      variancePercent: shipmentVariance.variancePercent,
      totalSalesQty: entryRows.reduce((s, r) => s + r.salesQty, 0),
      totalStockQty: entryRows.reduce((s, r) => s + r.stockQty, 0),
      totalMemoQty: entryRows.reduce((s, r) => s + r.memoQty, 0)
    },
    byPoint
  };
};
var qcService = {
  getShipmentOrderChecks,
  upsertShipmentOrderCheck,
  getDataEntries,
  upsertDataEntry,
  getSalesStock: getSalesStock2,
  getSummary: getSummary3
};

// src/modules/reports/reports.controller.ts
var report = (message, fn) => catchAsync(async (req, res) => {
  const result = await fn(req);
  sendResponse(res, {
    status: status45.OK,
    success: true,
    message,
    data: result?.data !== undefined && result?.meta ? result.data : result,
    meta: result?.meta
  });
});
var csvDownload = (filename, fn) => catchAsync(async (req, res) => {
  const csv = await fn(req);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(status45.OK).send(csv);
});
var getSss2 = report("SSS report fetched successfully", (req) => reportsService.getSss(req.user, req.query));
var getRouteWiseStt = report("Route wise STT report fetched successfully", (req) => reportsService.getRouteWiseStt(req.user, req.query));
var getRouteWiseMemo = report("Route wise memo report fetched successfully", (req) => reportsService.getRouteWiseMemo(req.user, req.query));
var getByOutlet2 = report("By outlet report fetched successfully", (req) => reportsService.getByOutlet(req.user, req.query));
var getByOutletStt = report("By outlet STT fetched successfully", (req) => reportsService.getByOutletStt(req.user, req.query));
var getByOutletMemo = report("By outlet memo fetched successfully", (req) => reportsService.getByOutletMemo(req.user, req.query));
var getDsRrs2 = report("DS RRS report fetched successfully", (req) => reportsService.getDsRrs(req.user, req.query));
var createDsRrs2 = catchAsync(async (req, res) => {
  const result = await reportsService.createDsRrs(req.user, req.body);
  sendResponse(res, {
    status: status45.CREATED,
    success: true,
    message: "DS RRS report created successfully",
    data: result
  });
});
var getAds = catchAsync(async (req, res) => {
  if (req.query.format === "csv") {
    const csv = await reportsService.getAdsCsv(req.user, req.query);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="ads-report.csv"');
    return res.status(status45.OK).send(csv);
  }
  const result = await reportsService.getAdsRows(req.user, req.query);
  sendResponse(res, {
    status: status45.OK,
    success: true,
    message: "ADS report fetched successfully",
    data: result
  });
});
var downloadAds = csvDownload("ads-report.csv", (req) => reportsService.getAdsCsv(req.user, req.query));
var downloadStt = csvDownload("stt-report.csv", (req) => reportsService.getSttCsv(req.user, req.query));
var getBrandWiseSales2 = report("Brand wise sales fetched successfully", (req) => reportsService.getBrandWiseSales(req.user, req.query));
var getRetailerCount2 = report("Retailer count fetched successfully", (req) => reportsService.getRetailerCount(req.user, req.query));
var getStockMovement2 = report("Stock movement fetched successfully", (req) => reportsService.getStockMovement(req.user, req.query));
var getClosingStock2 = report("Closing stock fetched successfully", (req) => reportsService.getClosingStock(req.user, req.query));
var getSalesPlanVsStt2 = report("Sales plan vs STT fetched successfully", (req) => reportsService.getSalesPlanVsStt(req.user, req.query));
var getPriceBook2 = report("Price book fetched successfully", (req) => reportsService.getPriceBook(req.user, req.query));
var getSalesTrend2 = report("Sales trend fetched successfully", (req) => reportsService.getSalesTrend(req.user, req.query));
var getDataEntryStatus2 = report("Data entry status fetched successfully", (req) => reportsService.getDataEntryStatus(req.user, req.query));
var getShipmentDetails = report("Shipment details fetched successfully", (req) => reportsService.getShipmentDetails(req.user, req.query));
var getShipmentSummary = report("Shipment summary fetched successfully", (req) => reportsService.getShipmentSummary(req.user, req.query));
var getIgtDetails = report("IGT details fetched successfully", (req) => reportsService.getIgtDetails(req.user, req.query));
var getIgtSummary = report("IGT summary fetched successfully", (req) => reportsService.getIgtSummary(req.user, req.query));
var getSalesStockDetails = report("Sales and stock details fetched successfully", (req) => reportsService.getSalesStockDetails(req.user, req.query));
var getSalesStockSummary = report("Sales and stock summary fetched successfully", (req) => reportsService.getSalesStockSummary(req.user, req.query));
var getQcSummary = report("QC summary fetched successfully", (req) => qcService.getSummary(req.user, req.query));
var reportsController = {
  getSss: getSss2,
  getRouteWiseStt,
  getRouteWiseMemo,
  getByOutlet: getByOutlet2,
  getByOutletStt,
  getByOutletMemo,
  getDsRrs: getDsRrs2,
  createDsRrs: createDsRrs2,
  getAds,
  downloadAds,
  downloadStt,
  getBrandWiseSales: getBrandWiseSales2,
  getRetailerCount: getRetailerCount2,
  getStockMovement: getStockMovement2,
  getClosingStock: getClosingStock2,
  getSalesPlanVsStt: getSalesPlanVsStt2,
  getPriceBook: getPriceBook2,
  getSalesTrend: getSalesTrend2,
  getDataEntryStatus: getDataEntryStatus2,
  getShipmentDetails,
  getShipmentSummary,
  getIgtDetails,
  getIgtSummary,
  getSalesStockDetails,
  getSalesStockSummary,
  getQcSummary
};

// src/modules/reports/reports.route.ts
var router18 = Router18();
router18.get("/sss", checkAuth(...ALL_ROLES), reportsController.getSss);
router18.get("/route-wise-stt", checkAuth(...ALL_ROLES), reportsController.getRouteWiseStt);
router18.get("/route-wise-memo", checkAuth(...ALL_ROLES), reportsController.getRouteWiseMemo);
router18.get("/by-outlet", checkAuth(...ALL_ROLES), reportsController.getByOutlet);
router18.get("/by-outlet-stt", checkAuth(...ALL_ROLES), reportsController.getByOutletStt);
router18.get("/by-outlet-memo", checkAuth(...ALL_ROLES), reportsController.getByOutletMemo);
router18.get(["/ds-rrs", "/dsrrs"], checkAuth(...ALL_ROLES), reportsController.getDsRrs);
router18.get("/ads", checkAuth(...ALL_ROLES), reportsController.getAds);
router18.get("/ads/download", checkAuth(...ALL_ROLES), reportsController.downloadAds);
router18.get("/stt/download", checkAuth(...ALL_ROLES), reportsController.downloadStt);
router18.get("/sales-stock-details", checkAuth(...ALL_ROLES), reportsController.getSalesStockDetails);
router18.get("/sales-stock-summary", checkAuth(...ALL_ROLES), reportsController.getSalesStockSummary);
router18.get("/brand-wise-sales", checkAuth(...ALL_ROLES), reportsController.getBrandWiseSales);
router18.get("/retailer-count", checkAuth(...ALL_ROLES), reportsController.getRetailerCount);
router18.get("/stock-movement", checkAuth(...ALL_ROLES), reportsController.getStockMovement);
router18.get("/sales-plan-vs-stt", checkAuth(...ALL_ROLES), reportsController.getSalesPlanVsStt);
router18.get("/price-book", checkAuth(...ALL_ROLES), reportsController.getPriceBook);
router18.get("/sales-trend", checkAuth(...ALL_ROLES), reportsController.getSalesTrend);
router18.get("/closing-stock", checkAuth(...ALL_ROLES), reportsController.getClosingStock);
router18.get("/data-entry-status", checkAuth(...ALL_ROLES), reportsController.getDataEntryStatus);
router18.get("/shipment-details", checkAuth(...ALL_ROLES), reportsController.getShipmentDetails);
router18.get("/shipment-summary", checkAuth(...ALL_ROLES), reportsController.getShipmentSummary);
router18.get("/igt-details", checkAuth(...ALL_ROLES), reportsController.getIgtDetails);
router18.get("/igt-summary", checkAuth(...ALL_ROLES), reportsController.getIgtSummary);
router18.get("/qc-summary", checkAuth(...ALL_ROLES), reportsController.getQcSummary);
var dsRrsWriters = [
  Role23.SUPER_ADMIN,
  Role23.ADMIN,
  Role23.HEAD_OF_TRADE,
  Role23.BUSINESS_MANAGER,
  Role23.COMPUTER_OPERATOR,
  Role23.TERRITORY_OFFICER,
  Role23.FG_SUPERVISOR
];
router18.post(["/ds-rrs", "/dsrrs"], checkAuth(...dsRrsWriters), reportsController.createDsRrs);
var reportsRoutes = router18;

// src/modules/dashboard/dashboard.route.ts
import { Router as Router19 } from "express";

// src/modules/dashboard/dashboard.controller.ts
import status46 from "http-status";

// src/modules/dashboard/dashboard.service.ts
var resolveFilteredPointIds = async (user, query) => {
  let filtered = null;
  const pointWhere = {};
  if (query.distributionPointId || query.pointId) {
    const pointId = query.distributionPointId || query.pointId;
    await assertPointAccess(user, pointId);
    return [pointId];
  }
  if (query.territoryId)
    pointWhere.territoryId = query.territoryId;
  if (query.distributionHouseId || query.houseId)
    pointWhere.distributionHouseId = query.distributionHouseId || query.houseId;
  if (query.areaId)
    pointWhere.distributionHouse = { areaId: query.areaId };
  if (query.regionId)
    pointWhere.distributionHouse = { area: { regionId: query.regionId } };
  if (Object.keys(pointWhere).length > 0) {
    const points = await prisma.distributionPoints.findMany({
      where: pointWhere,
      select: { id: true }
    });
    filtered = points.map((p) => p.id);
  }
  const allowed = await getAllowedPointIds(user);
  if (allowed === null)
    return filtered;
  if (filtered === null)
    return allowed;
  return filtered.filter((id) => allowed.includes(id));
};
var getSummary4 = async (user, query) => {
  const pointIds = await resolveFilteredPointIds(user, query);
  const pointFilter = pointIds === null ? {} : { distributionPointId: { in: pointIds } };
  const outletPointFilter = pointIds === null ? {} : { distributionPointsId: { in: pointIds } };
  let businessDate = null;
  if (query.businessDateId) {
    businessDate = await prisma.businessDate.findUnique({
      where: { id: query.businessDateId }
    });
  } else if (query.date) {
    const parsed = new Date(query.date);
    if (!Number.isNaN(parsed.getTime())) {
      const dayStart = new Date(parsed.toISOString().slice(0, 10));
      businessDate = await prisma.businessDate.findFirst({
        where: {
          businessDate: {
            gte: dayStart,
            lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000)
          }
        }
      });
    }
  }
  if (!businessDate) {
    businessDate = await prisma.businessDate.findFirst({
      orderBy: { businessDate: "desc" }
    });
  }
  const dateFilter = businessDate ? { businessDateId: businessDate.id } : { businessDateId: "__none__" };
  let skuFilter = {};
  if (query.segmentId || query.familyId || query.brandId) {
    const skuWhere = {};
    if (query.segmentId)
      skuWhere.segmentId = query.segmentId;
    if (query.familyId)
      skuWhere.familyId = query.familyId;
    if (query.brandId)
      skuWhere.brandId = query.brandId;
    const skus = await prisma.sttSku.findMany({
      where: skuWhere,
      select: { id: true }
    });
    skuFilter = { sttSkuId: { in: skus.map((s) => s.id) } };
  }
  const allowedHouseIds = await getAllowedHouseIds(user);
  const houseFilter = allowedHouseIds === null ? {} : { distributionHouseId: { in: allowedHouseIds } };
  const [
    outletCount,
    pointCount,
    todayByOutlet,
    routeWiseStt,
    routeWiseMemo,
    shipmentAggregate,
    newShipmentAggregate,
    stockAggregate,
    ownPointRows,
    salesPlanCount
  ] = await Promise.all([
    prisma.outlet.count({ where: outletPointFilter }),
    pointIds === null ? prisma.distributionPoints.count() : Promise.resolve(pointIds.length),
    prisma.byOutletStt.findMany({
      where: { ...dateFilter, ...pointFilter, ...skuFilter },
      include: { sttSku: { include: { retailerPrice: true } } }
    }),
    prisma.routeWiseStt.findMany({
      where: { ...dateFilter, ...pointFilter, ...skuFilter }
    }),
    prisma.routeWiseMemo.findMany({
      where: { ...dateFilter, ...pointFilter, ...skuFilter }
    }),
    prisma.shipmentOrder.aggregate({
      where: houseFilter,
      _sum: { quantity: true },
      _count: { id: true }
    }),
    prisma.newShipment.aggregate({
      where: houseFilter,
      _sum: { onHandStock: true, ShipmentQuantity: true }
    }),
    prisma.stockManagement.aggregate({
      where: businessDate ? { businessDateId: businessDate.id } : {},
      _sum: { closing: true, skuOpening: true, shipment: true, igt: true, stt: true }
    }),
    prisma.ownPointDistribution.findMany({
      where: { ...pointFilter, ...skuFilter },
      include: { sttSku: { include: { retailerPrice: true } } }
    }),
    prisma.salesPlan.count({
      where: {
        status: "ACTIVE",
        ...pointIds === null ? {} : { pointId: { in: pointIds } },
        ...skuFilter
      }
    })
  ]);
  const todayStt = todayByOutlet.reduce((s, r) => s + r.stt, 0);
  const todayMemo = todayByOutlet.reduce((s, r) => s + r.memo, 0);
  const sttValue = todayByOutlet.reduce((s, r) => s + r.stt * toFloat(r.sttSku?.retailerPrice?.price), 0);
  const closingStockQty = ownPointRows.reduce((s, r) => s + r.pointOnHandStock, 0);
  const closingStockValue = ownPointRows.reduce((s, r) => s + r.pointOnHandStock * toFloat(r.sttSku?.retailerPrice?.price), 0);
  let mtdStt = 0;
  if (businessDate) {
    const bd = new Date(businessDate.businessDate);
    const monthStart = new Date(bd.getFullYear(), bd.getMonth(), 1);
    const monthDates = await prisma.businessDate.findMany({
      where: { businessDate: { gte: monthStart, lte: bd } },
      select: { id: true }
    });
    const mtdAggregate = await prisma.routeWiseStt.aggregate({
      where: {
        businessDateId: { in: monthDates.map((d) => d.id) },
        ...pointFilter,
        ...skuFilter
      },
      _sum: { totalStt: true }
    });
    mtdStt = mtdAggregate._sum.totalStt || 0;
  }
  const outletsForRows = await prisma.outlet.findMany({
    where: { prismID: { in: todayByOutlet.map((r) => r.retailerCode) } },
    select: { prismID: true, section: true, routeNumber: true }
  });
  const outletMap = new Map(outletsForRows.map((o) => [o.prismID, o]));
  const sectionMap = new Map;
  for (const row of todayByOutlet) {
    const section = outletMap.get(row.retailerCode)?.section || "Unknown";
    const group = sectionMap.get(section) || {
      section,
      totalStt: 0,
      totalMemo: 0,
      outlets: 0
    };
    group.totalStt += row.stt;
    group.totalMemo += row.memo;
    group.outlets += 1;
    sectionMap.set(section, group);
  }
  return {
    businessDate: businessDate ? { id: businessDate.id, businessDate: businessDate.businessDate } : null,
    scope: isGlobalUser(user) ? "global" : "scoped",
    counts: {
      outlets: outletCount,
      points: pointCount,
      activeSalesPlans: salesPlanCount
    },
    today: {
      stt: todayStt,
      memo: todayMemo,
      sttValue,
      routeWiseStt: routeWiseStt.reduce((s, r) => s + r.totalStt, 0),
      targetOutlet: routeWiseMemo.reduce((s, r) => s + r.target, 0),
      successfulCall: routeWiseMemo.reduce((s, r) => s + r.successfulCall, 0)
    },
    widgets: {
      sttValue,
      closingStockValue,
      closingStockQty,
      mtdSttVsPlan: {
        mtdStt,
        activePlanCount: salesPlanCount,
        note: "Schema te SalesPlan e plan quantity nai, tai plan count dekhano hoyeche"
      },
      sectionWisePerformance: [...sectionMap.values()]
    },
    shipment: {
      orders: shipmentAggregate._count.id,
      totalQuantity: shipmentAggregate._sum.quantity || 0,
      newShipmentOnHand: newShipmentAggregate._sum.onHandStock || 0,
      newShipmentQuantity: newShipmentAggregate._sum.ShipmentQuantity || 0
    },
    stock: {
      closing: stockAggregate._sum.closing || 0,
      opening: stockAggregate._sum.skuOpening || 0,
      shipment: stockAggregate._sum.shipment || 0,
      igt: stockAggregate._sum.igt || 0,
      stt: stockAggregate._sum.stt || 0,
      ownPointOnHand: closingStockQty
    }
  };
};
var getSummaryCsv = async (user, query) => {
  const summary = await getSummary4(user, query);
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["Section", "Total STT", "Total Memo", "Outlets"].join(","),
    ...summary.widgets.sectionWisePerformance.map((r) => [r.section, r.totalStt, r.totalMemo, r.outlets].map(escape).join(","))
  ];
  return lines.join(`
`);
};
var dashboardService = { getSummary: getSummary4, getSummaryCsv };

// src/modules/dashboard/dashboard.controller.ts
var getSummary5 = catchAsync(async (req, res) => {
  if (req.query.format === "csv") {
    const csv = await dashboardService.getSummaryCsv(req.user, req.query);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="dashboard-summary.csv"');
    return res.status(status46.OK).send(csv);
  }
  const result = await dashboardService.getSummary(req.user, req.query);
  sendResponse(res, {
    status: status46.OK,
    success: true,
    message: "Dashboard summary fetched successfully",
    data: result
  });
});
var dashboardController = { getSummary: getSummary5 };

// src/modules/dashboard/dashboard.route.ts
var router19 = Router19();
router19.get("/summary", checkAuth(...ALL_ROLES), dashboardController.getSummary);
router19.get("/", checkAuth(...ALL_ROLES), dashboardController.getSummary);
var dashboardRoutes = router19;

// src/modules/user/user.route.ts
import { Role as Role25 } from "@prisma/client";
import { Router as Router20 } from "express";

// src/modules/user/user.controller.ts
import status48 from "http-status";

// src/modules/user/user.service.ts
import { Role as Role24, UserStatus as UserStatus4 } from "@prisma/client";
import status47 from "http-status";
var userInclude = {
  region: { select: { id: true, name: true } },
  area: { select: { id: true, name: true } },
  distributionHouse: { select: { id: true, name: true } },
  territory: { select: { id: true, name: true } },
  distributionPoint: { select: { id: true, name: true, code: true } }
};
var buildWhere2 = (query) => {
  const where = { isDeleted: false };
  if (query.role) {
    if (!ALL_ROLES.includes(query.role)) {
      throw new AppError(status47.BAD_REQUEST, `Invalid role: ${query.role}`);
    }
    where.role = query.role;
  }
  if (query.status)
    where.status = query.status;
  if (query.regionId)
    where.regionId = query.regionId;
  if (query.areaId)
    where.areaId = query.areaId;
  if (query.distributionHouseId || query.houseId)
    where.distributionHouseId = query.distributionHouseId || query.houseId;
  if (query.territoryId)
    where.territoryId = query.territoryId;
  if (query.distributionPointId || query.pointId)
    where.distributionPointId = query.distributionPointId || query.pointId;
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } }
    ];
  }
  return where;
};
var getUsers = async (_user, query) => {
  const where = buildWhere2(query);
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: userInclude
    }),
    prisma.user.count({ where })
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var getUserById = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    include: userInclude
  });
  if (!user || user.isDeleted) {
    throw new AppError(status47.NOT_FOUND, "User not found");
  }
  return user;
};
var getUsersByPoint = async (pointId, query) => {
  const point = await prisma.distributionPoints.findUnique({
    where: { id: pointId }
  });
  if (!point)
    throw new AppError(status47.NOT_FOUND, "Distribution point not found");
  return getUsers({}, { ...query, distributionPointId: pointId });
};
var getUsersByRole = async (role, query) => {
  return getUsers({}, { ...query, role });
};
var updateUser = async (actor, id, payload) => {
  if (actor.role !== Role24.SUPER_ADMIN && actor.role !== Role24.ADMIN) {
    throw new AppError(status47.FORBIDDEN, "Forbidden access! Only Super Admin / Admin can update user role/status/scope.");
  }
  const existing = await getUserById(id);
  const data = {};
  if (payload.role !== undefined) {
    if (!ALL_ROLES.includes(payload.role)) {
      throw new AppError(status47.BAD_REQUEST, `Invalid role: ${payload.role}`);
    }
    if (actor.id === id && payload.role !== existing.role) {
      throw new AppError(status47.BAD_REQUEST, "Nijer role nije change kora jabe na");
    }
    data.role = payload.role;
  }
  if (payload.status !== undefined) {
    if (payload.status !== UserStatus4.ACTIVE && payload.status !== UserStatus4.BLOCKED && payload.status !== UserStatus4.DELETED) {
      throw new AppError(status47.BAD_REQUEST, "status must be ACTIVE, BLOCKED or DELETED");
    }
    if (actor.id === id && payload.status !== UserStatus4.ACTIVE) {
      throw new AppError(status47.BAD_REQUEST, "Nijeke nije block/delete kora jabe na");
    }
    data.status = payload.status;
    if (payload.status === UserStatus4.DELETED) {
      data.isDeleted = true;
      data.deletedAt = new Date;
    }
  }
  if (payload.name !== undefined)
    data.name = String(payload.name);
  const scopeChecks = [
    ["regionId", "region"],
    ["areaId", "area"],
    ["distributionHouseId", "distributionHouse"],
    ["territoryId", "territory"],
    ["distributionPointId", "distributionPoints"]
  ];
  for (const [field, model] of scopeChecks) {
    if (payload[field] !== undefined) {
      if (payload[field] === null || payload[field] === "") {
        data[field] = null;
      } else {
        const found = await prisma[model].findUnique({
          where: { id: payload[field] }
        });
        if (!found) {
          throw new AppError(status47.BAD_REQUEST, `Invalid ${field}`);
        }
        data[field] = payload[field];
      }
    }
  }
  return prisma.user.update({
    where: { id },
    data,
    include: userInclude
  });
};
var userService = {
  getUsers,
  getUserById,
  getUsersByPoint,
  getUsersByRole,
  updateUser
};

// src/modules/user/user.controller.ts
var getUsers2 = catchAsync(async (req, res) => {
  const result = await userService.getUsers(req.user, req.query);
  sendResponse(res, {
    status: status48.OK,
    success: true,
    message: "Users fetched successfully",
    data: result.data,
    meta: result.meta
  });
});
var getUserById2 = catchAsync(async (req, res) => {
  const result = await userService.getUserById(req.params.id);
  sendResponse(res, {
    status: status48.OK,
    success: true,
    message: "User fetched successfully",
    data: result
  });
});
var getUsersByPoint2 = catchAsync(async (req, res) => {
  const result = await userService.getUsersByPoint(req.params.pointId, req.query);
  sendResponse(res, {
    status: status48.OK,
    success: true,
    message: "Point users fetched successfully",
    data: result.data,
    meta: result.meta
  });
});
var getUsersByRole2 = catchAsync(async (req, res) => {
  const result = await userService.getUsersByRole(req.params.role, req.query);
  sendResponse(res, {
    status: status48.OK,
    success: true,
    message: "Users fetched successfully",
    data: result.data,
    meta: result.meta
  });
});
var updateUser2 = catchAsync(async (req, res) => {
  const result = await userService.updateUser(req.user, req.params.id, req.body);
  sendResponse(res, {
    status: status48.OK,
    success: true,
    message: "User updated successfully",
    data: result
  });
});
var userController = {
  getUsers: getUsers2,
  getUserById: getUserById2,
  getUsersByPoint: getUsersByPoint2,
  getUsersByRole: getUsersByRole2,
  updateUser: updateUser2
};

// src/modules/user/user.route.ts
var router20 = Router20();
var adminReaders = [Role25.SUPER_ADMIN, Role25.ADMIN, Role25.HEAD_OF_TRADE];
var adminWriters = [Role25.SUPER_ADMIN, Role25.ADMIN];
router20.get("/", checkAuth(...adminReaders), userController.getUsers);
router20.get("/by-point/:pointId", checkAuth(...adminReaders), userController.getUsersByPoint);
router20.get("/by-role/:role", checkAuth(...adminReaders), userController.getUsersByRole);
router20.get("/:id", checkAuth(...adminReaders), userController.getUserById);
router20.patch("/:id", checkAuth(...adminWriters), userController.updateUser);
var userRoutes = router20;

// src/modules/system/system.route.ts
import { Router as Router21 } from "express";

// src/shared/utils/permissions.ts
import { Role as Role26 } from "@prisma/client";
var PERMISSIONS = {
  dashboard: { view: "ALL" },
  retailer: {
    view: "ALL",
    export: "ALL",
    upload: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.BUSINESS_MANAGER]
  },
  stock: {
    view: "ALL",
    entry: [
      Role26.SUPER_ADMIN,
      Role26.ADMIN,
      Role26.HEAD_OF_TRADE,
      Role26.FG_SUPERVISOR,
      Role26.BUSINESS_MANAGER,
      Role26.COMPUTER_OPERATOR,
      Role26.TERRITORY_OFFICER,
      Role26.AREA_MANAGER
    ],
    transfer: [
      Role26.SUPER_ADMIN,
      Role26.ADMIN,
      Role26.HEAD_OF_TRADE,
      Role26.FG_SUPERVISOR,
      Role26.BUSINESS_MANAGER,
      Role26.COMPUTER_OPERATOR,
      Role26.TERRITORY_OFFICER,
      Role26.AREA_MANAGER
    ]
  },
  shipment: {
    view: "ALL",
    entry: "WRITERS",
    unlockRequest: "ALL",
    unlock: [Role26.SUPER_ADMIN, Role26.ADMIN]
  },
  salesPlan: {
    view: "ALL",
    entry: [
      Role26.SUPER_ADMIN,
      Role26.ADMIN,
      Role26.HEAD_OF_TRADE,
      Role26.REGIONAL_MANAGER,
      Role26.AREA_MANAGER,
      Role26.TERRITORY_OFFICER,
      Role26.BUSINESS_MANAGER,
      Role26.COMPUTER_OPERATOR
    ],
    skuControlEdit: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.BUSINESS_MANAGER]
  },
  webEntry: { view: "ALL", salesEntry: "WRITERS", sync: "WRITERS" },
  finalSubmit: {
    view: "ALL",
    routeSubmit: "WRITERS",
    pointSubmit: "WRITERS",
    approve: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.BUSINESS_MANAGER]
  },
  reports: { view: "ALL", export: "ALL", download: "ALL" },
  qc: {
    view: "ALL",
    entry: [
      Role26.BUSINESS_MANAGER,
      Role26.ADMIN,
      Role26.SUPER_ADMIN,
      Role26.COMPUTER_OPERATOR
    ]
  },
  backMargin: {
    view: "ALL",
    download: "ALL",
    topSheet: "ALL",
    upload: [
      Role26.FINANCE_CONTROLLER,
      Role26.ACCOUNTS_OFFICER,
      Role26.BUSINESS_MANAGER,
      Role26.ADMIN,
      Role26.SUPER_ADMIN
    ]
  },
  userAccessReview: {
    view: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.HEAD_OF_TRADE],
    review: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.HEAD_OF_TRADE]
  },
  userManagement: {
    view: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.HEAD_OF_TRADE],
    create: [Role26.SUPER_ADMIN, Role26.ADMIN],
    edit: [Role26.SUPER_ADMIN, Role26.ADMIN]
  },
  masterData: {
    view: "ALL",
    edit: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.HEAD_OF_TRADE]
  },
  auditLog: {
    view: [
      Role26.SUPER_ADMIN,
      Role26.ADMIN,
      Role26.HEAD_OF_TRADE,
      Role26.REGIONAL_MANAGER,
      Role26.BUSINESS_MANAGER
    ],
    export: [Role26.SUPER_ADMIN, Role26.ADMIN, Role26.BUSINESS_MANAGER]
  }
};
var AUDIT_VIEWERS = [
  Role26.SUPER_ADMIN,
  Role26.ADMIN,
  Role26.HEAD_OF_TRADE,
  Role26.REGIONAL_MANAGER,
  Role26.BUSINESS_MANAGER
];

// src/modules/system/system.controller.ts
import status49 from "http-status";

// src/modules/system/system.service.ts
var getPermissions = async (user) => ({
  role: user.role,
  permissions: PERMISSIONS
});
var auditWhere = async (user, query) => {
  const where = {};
  if (query.module)
    where.module = String(query.module).toUpperCase();
  if (query.action)
    where.action = String(query.action).toUpperCase();
  if (query.userId)
    where.userId = query.userId;
  if (query.pointId || query.distributionPointId)
    where.pointId = query.pointId || query.distributionPointId;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from)
      where.createdAt.gte = new Date(query.from);
    if (query.to)
      where.createdAt.lt = new Date(new Date(query.to).getTime() + 24 * 60 * 60 * 1000);
  }
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { userName: { contains: search, mode: "insensitive" } },
      { action: { contains: search, mode: "insensitive" } },
      { entity: { contains: search, mode: "insensitive" } }
    ];
  }
  const allowed = await getAllowedPointIds(user);
  if (allowed !== null && !where.pointId) {
    where.OR = [...where.OR || [], { pointId: { in: allowed } }, { userId: user.id }];
  }
  return where;
};
var getAuditLogs = async (user, query) => {
  const where = await auditWhere(user, query);
  const { page, limit, skip, take } = getPagination(query);
  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" }
    }),
    prisma.auditLog.count({ where })
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
};
var getAuditLogCsv = async (user, query) => {
  const where = await auditWhere(user, query);
  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 1e4
  });
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    "DateTime,User,Role,Action,Module,Entity,EntityId,PointId,Details",
    ...rows.map((r) => [
      r.createdAt.toISOString(),
      r.userName,
      r.userRole,
      r.action,
      r.module,
      r.entity,
      r.entityId,
      r.pointId,
      r.details ? JSON.stringify(r.details) : ""
    ].map(esc).join(","))
  ];
  return lines.join(`
`);
};
var systemService = { getPermissions, getAuditLogs, getAuditLogCsv };

// src/modules/system/system.controller.ts
var getPermissions2 = catchAsync(async (req, res) => {
  const result = await systemService.getPermissions(req.user);
  sendResponse(res, {
    status: status49.OK,
    success: true,
    message: "Permission matrix fetched successfully",
    data: result
  });
});
var getAuditLogs2 = catchAsync(async (req, res) => {
  const result = await systemService.getAuditLogs(req.user, req.query);
  sendResponse(res, {
    status: status49.OK,
    success: true,
    message: "Audit logs fetched successfully",
    data: result.data,
    meta: result.meta
  });
});
var exportAuditLogs = catchAsync(async (req, res) => {
  const csv = await systemService.getAuditLogCsv(req.user, req.query);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", 'attachment; filename="audit-log.csv"');
  res.send(csv);
});
var systemController = {
  getPermissions: getPermissions2,
  getAuditLogs: getAuditLogs2,
  exportAuditLogs
};

// src/modules/system/system.route.ts
var router21 = Router21();
router21.get("/permissions", checkAuth(...ALL_ROLES), systemController.getPermissions);
router21.get("/audit-logs", checkAuth(...AUDIT_VIEWERS), systemController.getAuditLogs);
router21.get("/audit-logs/export", checkAuth(...AUDIT_VIEWERS), systemController.exportAuditLogs);
var systemRoutes = router21;

// src/routes/index.ts
var router22 = Router22();
router22.use("/auth", authRoutes);
router22.use("/region", regionRoutes);
router22.use("/area", areaRoutes);
router22.use("/territory", territoryRoutes);
router22.use("/distribution", distributionRoutes);
router22.use("/distribution-point", distributionPointRoutes);
router22.use("/create-outlet", outletRoutes);
router22.use("/shipment", shipmentOrderRoutes);
router22.use("/distributor-price", distributorPriceRoutes);
router22.use("/new-shipment", newShipmentRoutes);
router22.use("/shipment-date", shipmentDateRoute);
router22.use("/master-data", masterDataRoutes);
router22.use("/outlet", outletEditPermissionRoutes);
router22.use("/outlet", outletRoutes);
router22.use("/web-entry", webEntryRoutes);
router22.use("/stock", stockRoutes);
router22.use("/sales-plan", salesPlanRoutes);
router22.use("/final-submit", finalSubmitRoutes);
router22.use("/reports", reportsRoutes);
router22.use("/dashboard", dashboardRoutes);
router22.use("/user", userRoutes);
router22.use("/users", userRoutes);
router22.use("/system", systemRoutes);
var apiRoutes = router22;

// src/shared/middlewares/error.middleware.ts
import status50 from "http-status";

// src/shared/errors/api-error.ts
class ApiError extends Error {
  statusCode;
  isOperational;
  constructor(statusCode, message, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, ApiError.prototype);
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

// src/shared/middlewares/error.middleware.ts
var isRecord = (value) => {
  return typeof value === "object" && value !== null;
};
var toErrorSource = (value) => {
  if (!isRecord(value))
    return null;
  const message = typeof value.message === "string" ? value.message : "Unknown error";
  const path = typeof value.path === "string" ? value.path : typeof value.field === "string" ? value.field : "";
  return { path, message };
};
var getStatusCode = (value) => {
  if (!isRecord(value))
    return null;
  const statusCodeCandidate = typeof value.statusCode === "number" ? value.statusCode : typeof value.status === "number" ? value.status : null;
  if (typeof statusCodeCandidate === "number" && Number.isInteger(statusCodeCandidate) && statusCodeCandidate >= 400 && statusCodeCandidate <= 599) {
    return statusCodeCandidate;
  }
  return null;
};
var isJsonParseError = (value) => {
  if (!(value instanceof SyntaxError))
    return false;
  if (!isRecord(value))
    return false;
  return "body" in value;
};
var isZodLikeError = (value) => {
  if (!isRecord(value))
    return false;
  if (!Array.isArray(value.issues))
    return false;
  return value.issues.every((issue) => {
    if (!isRecord(issue))
      return false;
    if (!Array.isArray(issue.path))
      return false;
    if (typeof issue.message !== "string")
      return false;
    return issue.path.every((segment) => typeof segment === "string" || typeof segment === "number");
  });
};
var errorHandler = (err, _req, res) => {
  const isDevelopment = envVars.NODE_ENV === "development";
  if (isDevelopment) {
    console.error("Global Error Handler:", err);
  }
  let errorSources = [];
  let statusCode = status50.INTERNAL_SERVER_ERROR;
  let message = "Internal Server Error";
  let stack;
  if (isZodLikeError(err)) {
    statusCode = status50.BAD_REQUEST;
    message = "Validation Error";
    errorSources = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message
    }));
    stack = err.stack;
  } else if (err instanceof AppError || err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    stack = err.stack;
    errorSources = [{ path: "", message: err.message }];
  } else if (isJsonParseError(err)) {
    statusCode = status50.BAD_REQUEST;
    message = "Invalid JSON payload";
    stack = err.stack;
    errorSources = [{ path: "body", message }];
  } else if (err instanceof Error) {
    statusCode = getStatusCode(err) ?? status50.INTERNAL_SERVER_ERROR;
    message = err.message || message;
    stack = err.stack;
    errorSources = [{ path: "", message }];
  } else if (isRecord(err)) {
    statusCode = getStatusCode(err) ?? status50.INTERNAL_SERVER_ERROR;
    if (typeof err.message === "string" && err.message.length > 0) {
      message = err.message;
    }
    const sources = [];
    if (Array.isArray(err.errorSources)) {
      err.errorSources.forEach((source) => {
        const normalized = toErrorSource(source);
        if (normalized) {
          sources.push(normalized);
        }
      });
    }
    if (Array.isArray(err.errors)) {
      err.errors.forEach((source) => {
        const normalized = toErrorSource(source);
        if (normalized) {
          sources.push(normalized);
        }
      });
    }
    errorSources = sources.length > 0 ? sources : [{ path: "", message: String(message) }];
  }
  const errorResponse = {
    success: false,
    message,
    errorSources,
    stack: isDevelopment ? stack : undefined
  };
  res.status(statusCode).json(errorResponse);
};
var globalErrorHandler = errorHandler;

// src/shared/middlewares/not-found.middleware.ts
import status51 from "http-status";
function notFound(req, res) {
  res.status(status51.NOT_FOUND).json({
    message: `Can't find ${req.originalUrl} on this server!`,
    path: req.originalUrl,
    date: Date()
  });
}

// src/app.ts
import { toNodeHandler } from "better-auth/node";
import path3 from "path";
var app = express();
app.set("query parser", (str) => qs.parse(str));
app.set("view engine", "ejs");
app.set("views", path3.resolve(process.cwd(), `src/templates`));
app.use(express.json({ limit: "10mb" }));
app.use(helmet());
app.use(logger);
app.use(cors);
app.use(limiter);
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
if (false) {}
app.get("/", (_req, res) => {
  res.status(200).json({
    title: "Welcome to Prism V2",
    description: "Enterprise FMCG Distribution ERP — A distribution management system.",
    version: "2.0.0",
    docs: "https://github.com/mahmud-reza-rafsun/prism-v2-backend"
  });
});
app.use("/api/auth", (req, res) => {
  return toNodeHandler(auth)(req, res);
});
app.use("/api/v1", apiRoutes);
app.use(notFound);
app.use(globalErrorHandler);

// src/vercel.ts
var vercel_default = app;
export {
  vercel_default as default
};
