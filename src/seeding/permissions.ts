import { PermissionEnum } from "src/commons/shared/enums/permissions.enum";

export const permissions = [
  // User Management
  {
    code: PermissionEnum.USER_MANAGEMENT_CREATE,
    name: 'Create User',
    description: 'Allows creating new users in the system.',
  },
  {
    code: PermissionEnum.USER_MANAGEMENT_READ,
    name: 'View Users',
    description: 'Allows viewing the list of users.',
  },
  {
    code: PermissionEnum.USER_MANAGEMENT_UPDATE,
    name: 'Update User',
    description: 'Allows updating existing user details.',
  },
  {
    code: PermissionEnum.USER_MANAGEMENT_DELETE,
    name: 'Delete User',
    description: 'Allows deleting users from the system.',
  },

  // Role Management
  {
    code: PermissionEnum.ROLE_MANAGEMENT_CREATE,
    name: 'Create Role',
    description: 'Allows creating new roles.',
  },
  {
    code: PermissionEnum.ROLE_MANAGEMENT_READ,
    name: 'View Roles',
    description: 'Allows viewing existing roles.',
  },
  {
    code: PermissionEnum.ROLE_MANAGEMENT_UPDATE,
    name: 'Update Role',
    description: 'Allows updating role details.',
  },
  {
    code: PermissionEnum.ROLE_MANAGEMENT_DELETE,
    name: 'Delete Role',
    description: 'Allows deleting roles from the system.',
  },

  // System Configuration
  {
    code: PermissionEnum.SYSTEM_CONFIG_CREATE,
    name: 'Create System Config',
    description: 'Allows creating new system configuration entries.',
  },
  {
    code: PermissionEnum.SYSTEM_CONFIG_READ,
    name: 'View System Config',
    description: 'Allows viewing system configuration settings.',
  },
  {
    code: PermissionEnum.SYSTEM_CONFIG_UPDATE,
    name: 'Update System Config',
    description: 'Allows updating system configuration settings.',
  },
  {
    code: PermissionEnum.SYSTEM_CONFIG_DELETE,
    name: 'Delete System Config',
    description: 'Allows deleting system configuration entries.',
  },

  // Transaction Management
  {
    code: PermissionEnum.TRANSACTION_READ,
    name: 'View Transactions',
    description: 'Allows viewing transaction data.',
  },
  {
    code: PermissionEnum.TRANSACTION_EXPORT,
    name: 'Export Transactions',
    description: 'Allows exporting transaction data.',
  },

  // Commission Validation
  {
    code: PermissionEnum.COMMISSION_VALIDATION_READ,
    name: 'View Commission Validation',
    description: 'Allows viewing commission validation data.',
  },
  {
    code: PermissionEnum.COMMISSION_VALIDATION_UPDATE,
    name: 'Update Commission Validation',
    description: 'Allows updating commission validation data.',
  },

  // Fraud Detection
  {
    code: PermissionEnum.FRAUD_DETECTION_READ,
    name: 'View Fraud Detection',
    description: 'Allows viewing fraud detection data.',
  },
  {
    code: PermissionEnum.FRAUD_DETECTION_UPDATE,
    name: 'Update Fraud Detection',
    description: 'Allows updating fraud detection information.',
  },

  // Rule Engine
  {
    code: PermissionEnum.RULE_ENGINE_CREATE,
    name: 'Create Rule',
    description: 'Allows creating new rules in the rule engine.',
  },
  {
    code: PermissionEnum.RULE_ENGINE_READ,
    name: 'View Rules',
    description: 'Allows viewing rules in the rule engine.',
  },
  {
    code: PermissionEnum.RULE_ENGINE_UPDATE,
    name: 'Update Rule',
    description: 'Allows updating existing rules in the rule engine.',
  },
  {
    code: PermissionEnum.RULE_ENGINE_DELETE,
    name: 'Delete Rule',
    description: 'Allows deleting rules from the rule engine.',
  },

  // Alert Management
  {
    code: PermissionEnum.ALERT_MANAGEMENT_CREATE,
    name: 'Create Alert',
    description: 'Allows creating new alerts.',
  },
  {
    code: PermissionEnum.ALERT_MANAGEMENT_READ,
    name: 'View Alerts',
    description: 'Allows viewing alert data.',
  },
  {
    code: PermissionEnum.ALERT_MANAGEMENT_UPDATE,
    name: 'Update Alert',
    description: 'Allows updating alert information.',
  },
  {
    code: PermissionEnum.ALERT_MANAGEMENT_DELETE,
    name: 'Delete Alert',
    description: 'Allows deleting alerts.',
  },

  // Case Management
  {
    code: PermissionEnum.CASE_MANAGEMENT_CREATE,
    name: 'Create Case',
    description: 'Allows creating new cases.',
  },
  {
    code: PermissionEnum.CASE_MANAGEMENT_READ,
    name: 'View Cases',
    description: 'Allows viewing case data.',
  },
  {
    code: PermissionEnum.CASE_MANAGEMENT_UPDATE,
    name: 'Update Case',
    description: 'Allows updating case information.',
  },
  {
    code: PermissionEnum.CASE_MANAGEMENT_DELETE,
    name: 'Delete Case',
    description: 'Allows deleting cases.',
  },

  // Reporting
  {
    code: PermissionEnum.REPORT_GENERATE,
    name: 'Generate Report',
    description: 'Allows generating reports.',
  },
  {
    code: PermissionEnum.REPORT_EXPORT,
    name: 'Export Report',
    description: 'Allows exporting reports.',
  },

  // Audit Trail
  {
    code: PermissionEnum.AUDIT_TRAIL_READ,
    name: 'View Audit Trail',
    description: 'Allows viewing audit trail data.',
  },
  {
    code: PermissionEnum.AUDIT_TRAIL_EXPORT,
    name: 'Export Audit Trail',
    description: 'Allows exporting audit trail data.',
  },

  // Dashboard
  {
    code: PermissionEnum.DASHBOARD_VIEW,
    name: 'View Dashboard',
    description: 'Allows viewing the dashboard.',
  },
] as const;