export enum UserStatus {
  PENDING = "pending", // Awaiting admin approval
  APPROVED = "approved", // Approved but not yet activated
  ACTIVE = "active", // Active and can login
  SUSPENDED = "suspended", // Temporarily suspended
  LOCKED = "locked", // Locked due to failed login attempts
  INACTIVE = "inactive", // Deactivated
}

export enum AuthProvider {
  LOCAL = "local", // Email/password
  MTN_AD = "mtn-ad", // MTN Active Directory
  MICROSOFT = "microsoft", // Microsoft SSO
  GOOGLE = "google", // Google SSO
}

export enum TenantMemberRole {
  OWNER = "owner", // Tenant owner with full permissions
  MEMBER = "member", // Tenant member with standard permissions
  ADMIN = "admin", // tenant leader with elevated permissions
  AUDITOR = "auditor", // Read-only access for auditing
  VIEWER = "viewer", // Can view tenant resources but not modify
}

export enum ActorType {
  USER = "user",
  APP = "app",
  SYSTEM = "system",
}

export enum MfaMethod {
  TOTP = "totp", // Time-based One-Time Password
  PUSH = "push", // Push notification
  FIDO2 = "fido2", // FIDO2/WebAuthn
}

export enum OtpMethod {
  EMAIL = "email",
  SMS = "sms",
  TOTP = "totp",
  HARDWARE = "hardware",
}

export enum UserRole {
  // General
  GENERAL_USER = "GENERAL_USER",

  // 🌐 System-level
  SUPER_ADMIN = "SUPER_ADMIN",
  TENANT_ADMIN = "TENANT_ADMIN",
  BRANCH_MANAGER = "BRANCH_MANAGER",

  // 💰 Finance & Accounting
  FINANCE_MANAGER = "FINANCE_MANAGER",
  ACCOUNTANT = "ACCOUNTANT",
  AUDITOR = "AUDITOR",
  CASHIER = "CASHIER",
  TREASURER = "TREASURER",

  // 🏬 Inventory & Operations
  INVENTORY_MANAGER = "INVENTORY_MANAGER",
  STORE_KEEPER = "STORE_KEEPER",
  PROCUREMENT_OFFICER = "PROCUREMENT_OFFICER",
  SUPPLIER = "SUPPLIER",
  OPERATOR = "OPERATOR",

  // 📦 Logistics & Supply Chain
  DISPATCHER = "DISPATCHER",
  WAREHOUSE_MANAGER = "WAREHOUSE_MANAGER",
  DRIVER = "DRIVER",

  // 🧾 Reporting & Compliance
  RISK_MANAGER = "RISK_MANAGER",
  COMPLIANCE_OFFICER = "COMPLIANCE_OFFICER",

  // 🧑‍💼 Customer & Sales
  SALES_REPRESENTATIVE = "SALES_REPRESENTATIVE",
  CUSTOMER_SERVICE = "CUSTOMER_SERVICE",
  MARKETING_OFFICER = "MARKETING_OFFICER",

  // ⚙️ Technical / Support
  SYSTEM_ANALYST = "SYSTEM_ANALYST",
  SUPPORT_ENGINEER = "SUPPORT_ENGINEER",
  IT_ADMIN = "IT_ADMIN",

  // 📊 Read-only / Insights
  VIEWER = "VIEWER",
}

export const RolePermissions: Record<UserRole, string[]> = {
  // General
  [UserRole.GENERAL_USER]: ["profile.view", "settings.view"],
  // System-level
  [UserRole.SUPER_ADMIN]: ["*"], // all access
  [UserRole.TENANT_ADMIN]: [
    "users.manage",
    "roles.assign",
    "finance.view",
    "reports.view",
    "inventory.manage",
    "sales.manage",
    "settings.update",
  ],
  [UserRole.BRANCH_MANAGER]: [
    "sales.manage",
    "inventory.manage",
    "finance.view",
    "reports.view",
  ],

  // Finance
  [UserRole.FINANCE_MANAGER]: [
    "finance.manage",
    "transactions.approve",
    "reports.finance",
  ],
  [UserRole.ACCOUNTANT]: [
    "finance.record",
    "finance.reconcile",
    "reports.finance",
  ],
  [UserRole.AUDITOR]: ["finance.audit", "reports.view"],
  [UserRole.CASHIER]: ["sales.create", "sales.refund", "transactions.view"],
  [UserRole.TREASURER]: ["cash.manage", "deposits.create"],

  // Inventory & Operations
  [UserRole.INVENTORY_MANAGER]: ["inventory.manage", "inventory.reports"],
  [UserRole.STORE_KEEPER]: ["inventory.update", "inventory.receive"],
  [UserRole.PROCUREMENT_OFFICER]: ["procurement.create", "procurement.view"],
  [UserRole.SUPPLIER]: ["supplier.orders.view", "supplier.delivery.confirm"],
  [UserRole.OPERATOR]: ["pos.sell", "pos.refund"],

  // Logistics
  [UserRole.DISPATCHER]: ["dispatch.assign", "dispatch.track"],
  [UserRole.WAREHOUSE_MANAGER]: ["warehouse.manage", "inventory.transfer"],
  [UserRole.DRIVER]: ["delivery.view", "delivery.update"],

  // Compliance & Risk
  [UserRole.RISK_MANAGER]: ["risk.monitor", "alerts.resolve"],
  [UserRole.COMPLIANCE_OFFICER]: ["compliance.review", "audit.view"],

  // Customer & Sales
  [UserRole.SALES_REPRESENTATIVE]: ["sales.leads", "sales.customers"],
  [UserRole.CUSTOMER_SERVICE]: ["customer.tickets", "customer.feedback"],
  [UserRole.MARKETING_OFFICER]: ["marketing.campaigns", "marketing.analytics"],

  // Technical
  [UserRole.SYSTEM_ANALYST]: ["system.analytics", "logs.view"],
  [UserRole.SUPPORT_ENGINEER]: ["support.tickets", "support.resolve"],
  [UserRole.IT_ADMIN]: ["system.manage", "network.access", "backup.run"],

  // Read-only
  [UserRole.VIEWER]: ["reports.view"],
};
