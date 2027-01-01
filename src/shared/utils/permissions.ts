import { Role } from "@prisma/client";

// Role-based permission matrix — ek jaygay sob module er privilege.
// Backend route e checkAuth diye enforce hoy, frontend menu/button
// ei matrix dhorei show/hide kore (GET /system/permissions).
// CX Admin = ADMIN role (schema te alada CX_ADMIN nai).

export const PERMISSIONS = {
  dashboard: { view: "ALL" },
  retailer: {
    view: "ALL",
    export: "ALL",
    // Excel upload shudhu BM / CX Admin (ADMIN) / Super Admin
    upload: [Role.SUPER_ADMIN, Role.ADMIN, Role.BUSINESS_MANAGER],
  },
  stock: {
    view: "ALL",
    entry: [
      Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE, Role.FG_SUPERVISOR,
      Role.BUSINESS_MANAGER, Role.COMPUTER_OPERATOR, Role.TERRITORY_OFFICER,
      Role.AREA_MANAGER,
    ],
    transfer: [
      Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE, Role.FG_SUPERVISOR,
      Role.BUSINESS_MANAGER, Role.COMPUTER_OPERATOR, Role.TERRITORY_OFFICER,
      Role.AREA_MANAGER,
    ],
  },
  shipment: {
    view: "ALL",
    entry: "WRITERS",
    unlockRequest: "ALL",
    // Date chole gele shipment unlock shudhu CX Admin / Super Admin
    unlock: [Role.SUPER_ADMIN, Role.ADMIN],
  },
  salesPlan: {
    view: "ALL",
    entry: [
      Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE,
      Role.REGIONAL_MANAGER, Role.AREA_MANAGER, Role.TERRITORY_OFFICER,
      Role.BUSINESS_MANAGER, Role.COMPUTER_OPERATOR,
    ],
    // SKU on/off edit shudhu BM / CX Admin / Super Admin
    skuControlEdit: [Role.SUPER_ADMIN, Role.ADMIN, Role.BUSINESS_MANAGER],
  },
  webEntry: { view: "ALL", salesEntry: "WRITERS", sync: "WRITERS" },
  finalSubmit: {
    view: "ALL",
    routeSubmit: "WRITERS",
    pointSubmit: "WRITERS",
    approve: [Role.SUPER_ADMIN, Role.ADMIN, Role.BUSINESS_MANAGER],
  },
  reports: { view: "ALL", export: "ALL", download: "ALL" },
  qc: {
    view: "ALL",
    // QC entry shudhu BM / CX Admin (ADMIN) / Super Admin / Computer Operator
    entry: [
      Role.BUSINESS_MANAGER, Role.ADMIN, Role.SUPER_ADMIN,
      Role.COMPUTER_OPERATOR,
    ],
  },
  backMargin: {
    view: "ALL",
    download: "ALL",
    topSheet: "ALL",
    // Letter upload shudhu Finance Controller / Accounts Officer / BM /
    // CX Admin (ADMIN) / Super Admin
    upload: [
      Role.FINANCE_CONTROLLER, Role.ACCOUNTS_OFFICER, Role.BUSINESS_MANAGER,
      Role.ADMIN, Role.SUPER_ADMIN,
    ],
  },
  userAccessReview: {
    view: [Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE],
    review: [Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE],
  },
  userManagement: {
    view: [Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE],
    create: [Role.SUPER_ADMIN, Role.ADMIN],
    edit: [Role.SUPER_ADMIN, Role.ADMIN],
  },
  masterData: {
    view: "ALL",
    edit: [Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE],
  },
  auditLog: {
    view: [
      Role.SUPER_ADMIN, Role.ADMIN, Role.HEAD_OF_TRADE,
      Role.REGIONAL_MANAGER, Role.BUSINESS_MANAGER,
    ],
    export: [Role.SUPER_ADMIN, Role.ADMIN, Role.BUSINESS_MANAGER],
  },
} as const;

export const AUDIT_VIEWERS: Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.HEAD_OF_TRADE,
  Role.REGIONAL_MANAGER,
  Role.BUSINESS_MANAGER,
];
