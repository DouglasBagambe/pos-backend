// src/commons/decorators/audit-log.decorator.ts
import { SetMetadata, UseInterceptors } from '@nestjs/common';
import { AuditActionEnum } from '../shared/enums/audit.enums';

export const AUDIT_LOG_KEY = 'audit_log';

export interface AuditLogConfig {
  action?: AuditActionEnum;
  entityType?: string;
  entityId?: string;
  entityName?: string;
  description?: string;
}

/**
 * Decorator to enable audit logging for controller methods
 * @param config - Audit configuration options
 */
export const AuditLog = (config: AuditLogConfig = {}) => 
  SetMetadata(AUDIT_LOG_KEY, config);

// Convenience decorators for common audit actions
export const AuditCreate = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.CREATE,
    entityType,
    description: description || `Create ${entityType}`,
  });

export const AuditUpdate = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.UPDATE,
    entityType,
    description: description || `Update ${entityType}`,
  });

export const AuditDelete = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.DELETE,
    entityType,
    description: description || `Delete ${entityType}`,
  });

export const AuditView = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.READ,
    entityType,
    description: description || `View ${entityType}`,
  });

export const AuditLogin = () =>
  AuditLog({
    action: AuditActionEnum.LOGIN,
    entityType: 'USER_SESSION',
    description: 'User login attempt',
  });

export const AuditLogout = () =>
  AuditLog({
    action: AuditActionEnum.LOGOUT,
    entityType: 'USER_SESSION',
    description: 'User logout',
  });



export const AuditExport = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.DATA_EXPORT,
    entityType,
    description: description || `Export ${entityType}`,
  });

export const AuditImport = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.DATA_IMPORT,
    entityType,
    description: description || `Import ${entityType}`,
  });

export const AuditReport = (reportType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.EXPORT,
    entityType: 'REPORT',
    description: description || `Generate ${reportType} report`,
  });

export const AuditSearch = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.READ,
    entityType,
    description: description || `Search ${entityType}`,
  });

export const AuditDownload = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.EXPORT,
    entityType,
    description: description || `Download ${entityType}`,
  });

export const AuditUpload = (entityType: string, description?: string) =>
  AuditLog({
    action: AuditActionEnum.EXPORT,
    entityType,
    description: description || `Upload ${entityType}`,
  });

// Specialized decorators for common audit scenarios
export const AuditDashboardView = (section?: string) =>
  AuditLog({
    action: AuditActionEnum.READ,
    entityType: 'DASHBOARD',
    description: section ? `View ${section} dashboard section` : 'View dashboard',
  });

export const AuditReportView = (reportType: string) =>
  AuditLog({
    action: AuditActionEnum.READ,
    entityType: 'REPORT',
    description: `View ${reportType} report`,
  });

export const AuditAnalyticsView = (analyticsType: string) =>
  AuditLog({
    action: AuditActionEnum.READ,
    entityType: 'ANALYTICS',
    description: `View ${analyticsType} analytics`,
  });

export const AuditDataAccess = (dataType: string, operation: string = 'access') =>
  AuditLog({
    action: AuditActionEnum.READ,
    entityType: dataType.toUpperCase(),
    description: `${operation} ${dataType} data`,
  });

