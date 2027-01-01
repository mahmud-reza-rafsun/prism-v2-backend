/* eslint-disable @typescript-eslint/no-explicit-any */
import status from "http-status";
import { prisma } from "../../database/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAuditLog } from "../../shared/utils/audit-log";
import { ALL_ROLES, ScopeUser } from "../../shared/utils/scope";

// User Access Review — user list er sathe last review status.
// Review row na thakle status PENDING. Review korte parbe shudhu
// SUPER_ADMIN / ADMIN (CX) / HEAD_OF_TRADE (route e enforce).

// Prisma client regenerate na howa porjonto notun model any diye access
const db = prisma as any;

const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED"];

const userInclude = {
  region: { select: { id: true, name: true } },
  area: { select: { id: true, name: true } },
  distributionHouse: { select: { id: true, name: true } },
  territory: { select: { id: true, name: true } },
  distributionPoint: { select: { id: true, name: true, code: true } },
};

const getReviews = async (_user: ScopeUser, query: any) => {
  const statusFilter = query.status
    ? String(query.status).toUpperCase()
    : null;
  if (statusFilter && !REVIEW_STATUSES.includes(statusFilter)) {
    throw new AppError(
      status.BAD_REQUEST,
      "status must be PENDING, APPROVED or REJECTED",
    );
  }
  const where: any = { isDeleted: false };
  if (query.role) {
    if (!ALL_ROLES.includes(query.role)) {
      throw new AppError(status.BAD_REQUEST, `Invalid role: ${query.role}`);
    }
    where.role = query.role;
  }
  if (query.pointId || query.distributionPointId)
    where.distributionPointId = query.pointId || query.distributionPointId;
  if (query.houseId || query.distributionHouseId)
    where.distributionHouseId = query.houseId || query.distributionHouseId;
  if (query.search) {
    const search = String(query.search);
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: userInclude,
    take: 5000,
  });
  const userIds = users.map((u: any) => u.id);
  const reviews = userIds.length
    ? await db.userAccessReview.findMany({
        where: { userId: { in: userIds } },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const lastReviewByUser = new Map<string, any>();
  for (const review of reviews) {
    if (!lastReviewByUser.has(review.userId)) {
      lastReviewByUser.set(review.userId, review);
    }
  }
  const reviewerIds: string[] = [
    ...new Set<string>(
      reviews.map((r: any) => r.reviewerId).filter(Boolean),
    ),
  ];
  const reviewers = reviewerIds.length
    ? await prisma.user.findMany({
        where: { id: { in: reviewerIds } },
        select: { id: true, name: true, email: true, role: true },
      })
    : [];
  const reviewerMap = new Map(reviewers.map((r: any) => [r.id, r]));

  const all = users.map((user: any) => {
    const last = lastReviewByUser.get(user.id);
    const { password, ...safeUser } = user;
    void password;
    return {
      ...safeUser,
      point: user.distributionPoint,
      reviewStatus: last ? last.status : "PENDING",
      lastReview: last
        ? {
            id: last.id,
            status: last.status,
            remarks: last.remarks,
            reviewedAt: last.reviewedAt,
            reviewer: last.reviewerId
              ? reviewerMap.get(last.reviewerId) || null
              : null,
          }
        : null,
    };
  });

  const summary = {
    total: all.length,
    pending: all.filter((u: any) => u.reviewStatus === "PENDING").length,
    approved: all.filter((u: any) => u.reviewStatus === "APPROVED").length,
    rejected: all.filter((u: any) => u.reviewStatus === "REJECTED").length,
  };
  const filtered = statusFilter
    ? all.filter((u: any) => u.reviewStatus === statusFilter)
    : all;

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(500, Math.max(1, Number(query.limit) || 100));
  const data = filtered.slice((page - 1) * limit, page * limit);
  return {
    data,
    summary,
    meta: {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit) || 1,
    },
  };
};

const reviewUser = async (actor: ScopeUser, userId: string, payload: any) => {
  const reviewStatus = String(payload.status || "").toUpperCase();
  if (reviewStatus !== "APPROVED" && reviewStatus !== "REJECTED") {
    throw new AppError(status.BAD_REQUEST, "status must be APPROVED or REJECTED");
  }
  if (actor.id === userId) {
    throw new AppError(status.BAD_REQUEST, "Nijer access nije review kora jabe na");
  }
  const target = await prisma.user.findUnique({
    where: { id: userId },
    include: userInclude,
  });
  if (!target || target.isDeleted) {
    throw new AppError(status.NOT_FOUND, "User not found");
  }
  const previous = await db.userAccessReview.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  const saved = await db.userAccessReview.create({
    data: {
      userId,
      reviewerId: actor.id,
      status: reviewStatus,
      remarks: payload.remarks ? String(payload.remarks) : null,
      reviewedAt: new Date(),
    },
  });
  await writeAuditLog(actor, {
    action: `USER_ACCESS_${reviewStatus}`,
    module: "USER_ACCESS",
    entity: "UserAccessReview",
    entityId: saved.id,
    pointId: target.distributionPointId || null,
    details: {
      userId,
      userName: target.name,
      userEmail: target.email,
      userRole: target.role,
      before: previous ? previous.status : "PENDING",
      after: reviewStatus,
      remarks: saved.remarks,
    },
  });
  return {
    ...saved,
    user: {
      id: target.id,
      name: target.name,
      email: target.email,
      role: target.role,
      status: target.status,
      point: target.distributionPoint,
      distributionHouse: target.distributionHouse,
    },
    reviewStatus,
  };
};

export const userAccessService = { getReviews, reviewUser };
