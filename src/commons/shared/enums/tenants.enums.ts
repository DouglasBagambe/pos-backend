export enum TenantStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  INACTIVE = 'inactive',
  PENDING = 'pending',
}

export enum MembershipStatus {
  PENDING = 'pending', // Awaiting admin approval
  APPROVED = 'approved', // Approved but not yet activated
  ACTIVE = 'active', // Active and can login
  SUSPENDED = 'suspended', // Temporarily suspended
  LOCKED = 'locked', // Locked due to failed login attempts
  INACTIVE = 'inactive', // Deactivated
}

export enum TenantType {
  ENTERPRISE = 'enterprise',
  BUSINESS = 'business',
  STARTUP = 'startup',
  INDIVIDUAL = 'individual',
}

export enum MembershipPermissionsEnum {
  // User Management
  USER_MANAGEMENT_CREATE = 'users.create',
  USER_MANAGEMENT_READ = 'users.read',
  USER_MANAGEMENT_UPDATE = 'users.update',
  USER_MANAGEMENT_DELETE = 'users.delete',
  USER_MANAGEMENT_MANAGE = 'users.manage',

  // Role Management
  ROLE_MANAGEMENT_CREATE = 'roles.create',
  ROLE_MANAGEMENT_READ = 'roles.read',
  ROLE_MANAGEMENT_UPDATE = 'roles.update',
  ROLE_MANAGEMENT_DELETE = 'roles.delete',
  ROLE_ASSIGNMENT = 'roles.assign',

  // System Configuration
  SYSTEM_CONFIG_CREATE = 'system.create',
  SYSTEM_CONFIG_READ = 'system.read',
  SYSTEM_CONFIG_UPDATE = 'system.update',
  SYSTEM_CONFIG_DELETE = 'system.delete',
  SYSTEM_MANAGEMENT = 'system.manage',
  SYSTEM_ANALYTICS = 'system.analytics',

  // Transaction Management
  TRANSACTION_READ = 'transactions.read',
  TRANSACTION_VIEW = 'transactions.view',
  TRANSACTION_EXPORT = 'transactions.export',
  TRANSACTION_APPROVE = 'transactions.approve',

  // Commission Validation
  COMMISSION_VALIDATION_READ = 'commission.read',
  COMMISSION_VALIDATION_UPDATE = 'commission.update',

  // Fraud Detection
  FRAUD_DETECTION_READ = 'fraud.read',
  FRAUD_DETECTION_UPDATE = 'fraud.update',

  // Rule Engine
  RULE_ENGINE_CREATE = 'rules.create',
  RULE_ENGINE_READ = 'rules.read',
  RULE_ENGINE_UPDATE = 'rules.update',
  RULE_ENGINE_DELETE = 'rules.delete',

  // Alert Management
  ALERT_MANAGEMENT_CREATE = 'alerts.create',
  ALERT_MANAGEMENT_READ = 'alerts.read',
  ALERT_MANAGEMENT_UPDATE = 'alerts.update',
  ALERT_MANAGEMENT_DELETE = 'alerts.delete',
  ALERT_RESOLVE = 'alerts.resolve',

  // Reporting
  REPORT_GENERATE = 'reports.generate',
  REPORT_EXPORT = 'reports.export',
  REPORT_VIEW = 'reports.view',
  REPORT_FINANCE = 'reports.finance',

  // Audit Trail
  AUDIT_TRAIL_READ = 'audit.read',
  AUDIT_TRAIL_EXPORT = 'audit.export',
  AUDIT_VIEW = 'audit.view',

  // Dashboard
  DASHBOARD_VIEW = 'dashboard.view',

  // Case Management
  CASE_MANAGEMENT_CREATE = 'cases.create',
  CASE_MANAGEMENT_READ = 'cases.read',
  CASE_MANAGEMENT_UPDATE = 'cases.update',
  CASE_MANAGEMENT_DELETE = 'cases.delete',

  // Profile & Settings
  PROFILE_VIEW = 'profile.view',
  SETTINGS_VIEW = 'settings.view',
  SETTINGS_UPDATE = 'settings.update',

  // Finance Operations
  FINANCE_VIEW = 'finance.view',
  FINANCE_MANAGE = 'finance.manage',
  FINANCE_RECORD = 'finance.record',
  FINANCE_RECONCILE = 'finance.reconcile',
  FINANCE_AUDIT = 'finance.audit',

  // Inventory Management
  INVENTORY_MANAGE = 'inventory.manage',
  INVENTORY_UPDATE = 'inventory.update',
  INVENTORY_RECEIVE = 'inventory.receive',
  INVENTORY_TRANSFER = 'inventory.transfer',
  INVENTORY_REPORTS = 'inventory.reports',

  // Sales Operations
  SALES_MANAGE = 'sales.manage',
  SALES_CREATE = 'sales.create',
  SALES_REFUND = 'sales.refund',
  SALES_LEADS = 'sales.leads',
  SALES_CUSTOMERS = 'sales.customers',

  // Procurement
  PROCUREMENT_CREATE = 'procurement.create',
  PROCUREMENT_VIEW = 'procurement.view',

  // Supplier Operations
  SUPPLIER_ORDERS_VIEW = 'supplier.orders.view',
  SUPPLIER_DELIVERY_CONFIRM = 'supplier.delivery.confirm',

  // POS Operations
  POS_SELL = 'pos.sell',
  POS_REFUND = 'pos.refund',

  // Dispatch & Logistics
  DISPATCH_ASSIGN = 'dispatch.assign',
  DISPATCH_TRACK = 'dispatch.track',
  DELIVERY_VIEW = 'delivery.view',
  DELIVERY_UPDATE = 'delivery.update',

  // Warehouse Management
  WAREHOUSE_MANAGE = 'warehouse.manage',

  // Risk & Compliance
  RISK_MONITOR = 'risk.monitor',
  COMPLIANCE_REVIEW = 'compliance.review',

  // Customer Service
  CUSTOMER_TICKETS = 'customer.tickets',
  CUSTOMER_FEEDBACK = 'customer.feedback',

  // Marketing
  MARKETING_CAMPAIGNS = 'marketing.campaigns',
  MARKETING_ANALYTICS = 'marketing.analytics',

  // System & Support
  LOGS_VIEW = 'logs.view',
  SUPPORT_TICKETS = 'support.tickets',
  SUPPORT_RESOLVE = 'support.resolve',
  NETWORK_ACCESS = 'network.access',
  BACKUP_RUN = 'backup.run',

  // Cash Management
  CASH_MANAGE = 'cash.manage',
  DEPOSITS_CREATE = 'deposits.create',
}

export enum MembershipRoleEnum {
  // General
  GENERAL_USER = 'general_user',

  // 🌐 System-level
  TENANT_ADMIN = 'tenant_admin',
  BRANCH_MANAGER = 'branch_manager',

  // 💰 Finance & Accounting
  FINANCE_MANAGER = 'finance_manager',
  ACCOUNTANT = 'accountant',
  AUDITOR = 'auditor',
  CASHIER = 'cashier',
  TREASURER = 'treasurer',

  // 🏬 Inventory & Operations
  INVENTORY_MANAGER = 'inventory_manager',
  STORE_KEEPER = 'store_keeper',
  PROCUREMENT_OFFICER = 'procurement_officer',
  SUPPLIER = 'supplier',
  OPERATOR = 'operator',

  // 📦 Logistics & Supply Chain
  DISPATCHER = 'dispatcher',
  WAREHOUSE_MANAGER = 'warehouse_manager',
  DRIVER = 'driver',

  // 🧾 Reporting & Compliance
  RISK_MANAGER = 'risk_manager',
  COMPLIANCE_OFFICER = 'compliance_officer',

  // 🧑‍💼 Customer & Sales
  SALES_REPRESENTATIVE = 'sales_representative',
  CUSTOMER_SERVICE = 'customer_service',
  MARKETING_OFFICER = 'marketing_officer',

  // ⚙️ Technical / Support
  SYSTEM_ANALYST = 'system_analyst',
  SUPPORT_ENGINEER = 'support_engineer',
  IT_ADMIN = 'it_admin',

  // 📊 Read-only / Insights
  VIEWER = 'viewer',
}
export const MembershipRoleEnumPermissions: Record<
  MembershipRoleEnum,
  (MembershipPermissionsEnum | '*')[]
> = {
  // General
  [MembershipRoleEnum.GENERAL_USER]: [
    MembershipPermissionsEnum.PROFILE_VIEW,
    MembershipPermissionsEnum.SETTINGS_VIEW,
  ],

  // System-level
  [MembershipRoleEnum.TENANT_ADMIN]: [
    MembershipPermissionsEnum.USER_MANAGEMENT_MANAGE,
    MembershipPermissionsEnum.ROLE_ASSIGNMENT,
    MembershipPermissionsEnum.FINANCE_VIEW,
    MembershipPermissionsEnum.REPORT_VIEW,
    MembershipPermissionsEnum.INVENTORY_MANAGE,
    MembershipPermissionsEnum.SALES_MANAGE,
    MembershipPermissionsEnum.SETTINGS_UPDATE,
  ],

  [MembershipRoleEnum.BRANCH_MANAGER]: [
    MembershipPermissionsEnum.SALES_MANAGE,
    MembershipPermissionsEnum.INVENTORY_MANAGE,
    MembershipPermissionsEnum.FINANCE_VIEW,
    MembershipPermissionsEnum.REPORT_VIEW,
  ],

  // Finance
  [MembershipRoleEnum.FINANCE_MANAGER]: [
    MembershipPermissionsEnum.FINANCE_MANAGE,
    MembershipPermissionsEnum.TRANSACTION_APPROVE,
    MembershipPermissionsEnum.REPORT_FINANCE,
  ],

  [MembershipRoleEnum.ACCOUNTANT]: [
    MembershipPermissionsEnum.FINANCE_RECORD,
    MembershipPermissionsEnum.FINANCE_RECONCILE,
    MembershipPermissionsEnum.REPORT_FINANCE,
  ],

  [MembershipRoleEnum.AUDITOR]: [
    MembershipPermissionsEnum.FINANCE_AUDIT,
    MembershipPermissionsEnum.REPORT_VIEW,
  ],

  [MembershipRoleEnum.CASHIER]: [
    MembershipPermissionsEnum.SALES_CREATE,
    MembershipPermissionsEnum.SALES_REFUND,
    MembershipPermissionsEnum.TRANSACTION_VIEW,
  ],

  [MembershipRoleEnum.TREASURER]: [
    MembershipPermissionsEnum.CASH_MANAGE,
    MembershipPermissionsEnum.DEPOSITS_CREATE,
  ],

  // Inventory & Operations
  [MembershipRoleEnum.INVENTORY_MANAGER]: [
    MembershipPermissionsEnum.INVENTORY_MANAGE,
    MembershipPermissionsEnum.INVENTORY_REPORTS,
  ],

  [MembershipRoleEnum.STORE_KEEPER]: [
    MembershipPermissionsEnum.INVENTORY_UPDATE,
    MembershipPermissionsEnum.INVENTORY_RECEIVE,
  ],

  [MembershipRoleEnum.PROCUREMENT_OFFICER]: [
    MembershipPermissionsEnum.PROCUREMENT_CREATE,
    MembershipPermissionsEnum.PROCUREMENT_VIEW,
  ],

  [MembershipRoleEnum.SUPPLIER]: [
    MembershipPermissionsEnum.SUPPLIER_ORDERS_VIEW,
    MembershipPermissionsEnum.SUPPLIER_DELIVERY_CONFIRM,
  ],

  [MembershipRoleEnum.OPERATOR]: [
    MembershipPermissionsEnum.POS_SELL,
    MembershipPermissionsEnum.POS_REFUND,
  ],

  // Logistics
  [MembershipRoleEnum.DISPATCHER]: [
    MembershipPermissionsEnum.DISPATCH_ASSIGN,
    MembershipPermissionsEnum.DISPATCH_TRACK,
  ],

  [MembershipRoleEnum.WAREHOUSE_MANAGER]: [
    MembershipPermissionsEnum.WAREHOUSE_MANAGE,
    MembershipPermissionsEnum.INVENTORY_TRANSFER,
  ],

  [MembershipRoleEnum.DRIVER]: [
    MembershipPermissionsEnum.DELIVERY_VIEW,
    MembershipPermissionsEnum.DELIVERY_UPDATE,
  ],

  // Compliance & Risk
  [MembershipRoleEnum.RISK_MANAGER]: [
    MembershipPermissionsEnum.RISK_MONITOR,
    MembershipPermissionsEnum.ALERT_RESOLVE,
  ],

  [MembershipRoleEnum.COMPLIANCE_OFFICER]: [
    MembershipPermissionsEnum.COMPLIANCE_REVIEW,
    MembershipPermissionsEnum.AUDIT_VIEW,
  ],

  // Customer & Sales
  [MembershipRoleEnum.SALES_REPRESENTATIVE]: [
    MembershipPermissionsEnum.SALES_LEADS,
    MembershipPermissionsEnum.SALES_CUSTOMERS,
  ],

  [MembershipRoleEnum.CUSTOMER_SERVICE]: [
    MembershipPermissionsEnum.CUSTOMER_TICKETS,
    MembershipPermissionsEnum.CUSTOMER_FEEDBACK,
  ],

  [MembershipRoleEnum.MARKETING_OFFICER]: [
    MembershipPermissionsEnum.MARKETING_CAMPAIGNS,
    MembershipPermissionsEnum.MARKETING_ANALYTICS,
  ],

  // Technical
  [MembershipRoleEnum.SYSTEM_ANALYST]: [
    MembershipPermissionsEnum.SYSTEM_ANALYTICS,
    MembershipPermissionsEnum.LOGS_VIEW,
  ],

  [MembershipRoleEnum.SUPPORT_ENGINEER]: [
    MembershipPermissionsEnum.SUPPORT_TICKETS,
    MembershipPermissionsEnum.SUPPORT_RESOLVE,
  ],

  [MembershipRoleEnum.IT_ADMIN]: [
    MembershipPermissionsEnum.SYSTEM_MANAGEMENT,
    MembershipPermissionsEnum.NETWORK_ACCESS,
    MembershipPermissionsEnum.BACKUP_RUN,
  ],

  // Read-only
  [MembershipRoleEnum.VIEWER]: [MembershipPermissionsEnum.REPORT_VIEW],
};
