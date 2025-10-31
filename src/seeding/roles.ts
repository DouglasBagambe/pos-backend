import { UserRole } from "src/commons/shared/enums/users.enum";

export const roles = [
  // 🌐 SYSTEM-LEVEL
  {
    name: UserRole.SUPER_ADMIN,
    description:
      "System administrator with unrestricted access across all modules",
    permissions: ["*"], // all access
  },
  {
    name: UserRole.TENANT_ADMIN,
    description:
      "Tenant administrator with privileges to manage users, roles, and configurations within their organization",
    permissions: [
      "users.manage",
      "roles.assign",
      "finance.view",
      "reports.view",
      "inventory.manage",
      "sales.manage",
      "settings.update",
    ],
  },
  {
    name: UserRole.BRANCH_MANAGER,
    description:
      "Branch-level administrator overseeing sales, inventory, and financial reports",
    permissions: [
      "sales.manage",
      "inventory.manage",
      "finance.view",
      "reports.view",
    ],
  },

  // 💰 FINANCE & ACCOUNTING
  {
    name: UserRole.FINANCE_MANAGER,
    description:
      "Finance manager responsible for approvals, reconciliations, and financial reporting",
    permissions: ["finance.manage", "transactions.approve", "reports.finance"],
  },
  {
    name: UserRole.ACCOUNTANT,
    description:
      "Accountant responsible for recording financial transactions and reconciling accounts",
    permissions: ["finance.record", "finance.reconcile", "reports.finance"],
  },
  {
    name: UserRole.AUDITOR,
    description:
      "Internal or external auditor with access to financial records and reporting modules",
    permissions: ["finance.audit", "reports.view"],
  },
  {
    name: UserRole.CASHIER,
    description:
      "Cashier responsible for processing sales, refunds, and transactions",
    permissions: ["sales.create", "sales.refund", "transactions.view"],
  },
  {
    name: UserRole.TREASURER,
    description:
      "Treasurer responsible for cash management and approving deposits or withdrawals",
    permissions: ["cash.manage", "deposits.create"],
  },

  // 🏬 INVENTORY & OPERATIONS
  {
    name: UserRole.INVENTORY_MANAGER,
    description:
      "Inventory manager responsible for managing stock levels, transfers, and reports",
    permissions: ["inventory.manage", "inventory.reports"],
  },
  {
    name: UserRole.STORE_KEEPER,
    description:
      "Store keeper managing daily stock updates, receiving goods, and maintaining records",
    permissions: ["inventory.update", "inventory.receive"],
  },
  {
    name: UserRole.PROCUREMENT_OFFICER,
    description:
      "Procurement officer managing purchase requests, vendor interactions, and supply tracking",
    permissions: ["procurement.create", "procurement.view"],
  },
  {
    name: UserRole.SUPPLIER,
    description:
      "External supplier with limited access to view and confirm delivery orders",
    permissions: ["supplier.orders.view", "supplier.delivery.confirm"],
  },
  {
    name: UserRole.OPERATOR,
    description:
      "Frontline operator handling point-of-sale operations and customer transactions",
    permissions: ["pos.sell", "pos.refund"],
  },

  // 📦 LOGISTICS & SUPPLY CHAIN
  {
    name: UserRole.DISPATCHER,
    description:
      "Dispatcher responsible for assigning and tracking delivery or logistics operations",
    permissions: ["dispatch.assign", "dispatch.track"],
  },
  {
    name: UserRole.WAREHOUSE_MANAGER,
    description:
      "Warehouse manager responsible for stock control, transfers, and storage operations",
    permissions: ["warehouse.manage", "inventory.transfer"],
  },
  {
    name: UserRole.DRIVER,
    description:
      "Driver with limited access to delivery schedules and real-time status updates",
    permissions: ["delivery.view", "delivery.update"],
  },

  // 🧾 REPORTING & COMPLIANCE
  {
    name: UserRole.RISK_MANAGER,
    description:
      "Risk manager overseeing alerts, fraud indicators, and risk monitoring processes",
    permissions: ["risk.monitor", "alerts.resolve"],
  },
  {
    name: UserRole.COMPLIANCE_OFFICER,
    description:
      "Compliance officer ensuring regulatory and policy adherence within the organization",
    permissions: ["compliance.review", "audit.view"],
  },

  // 🧑‍💼 CUSTOMER & SALES
  {
    name: UserRole.SALES_REPRESENTATIVE,
    description:
      "Sales representative responsible for managing leads, clients, and sales activities",
    permissions: ["sales.leads", "sales.customers"],
  },
  {
    name: UserRole.CUSTOMER_SERVICE,
    description:
      "Customer service representative managing support tickets and customer feedback",
    permissions: ["customer.tickets", "customer.feedback"],
  },
  {
    name: UserRole.MARKETING_OFFICER,
    description:
      "Marketing officer responsible for running campaigns and analyzing marketing performance",
    permissions: ["marketing.campaigns", "marketing.analytics"],
  },

  // ⚙️ TECHNICAL & SUPPORT
  {
    name: UserRole.SYSTEM_ANALYST,
    description:
      "System analyst responsible for system-level analytics, monitoring, and data insights",
    permissions: ["system.analytics", "logs.view"],
  },
  {
    name: UserRole.SUPPORT_ENGINEER,
    description:
      "Support engineer responsible for handling support tickets and resolving technical issues",
    permissions: ["support.tickets", "support.resolve"],
  },
  {
    name: UserRole.IT_ADMIN,
    description:
      "IT administrator managing infrastructure, backups, and network configurations",
    permissions: ["system.manage", "network.access", "backup.run"],
  },

  // 📊 GENERAL & READ-ONLY
  {
    name: UserRole.GENERAL_USER,
    description:
      "Standard user with access to their personal profile and settings",
    permissions: ["profile.view", "settings.view"],
  },
  {
    name: UserRole.VIEWER,
    description:
      "Read-only user with access to view dashboards and reports without modification rights",
    permissions: ["reports.view"],
  },
] as const;
