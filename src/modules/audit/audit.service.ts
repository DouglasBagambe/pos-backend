import { Injectable, Logger, Inject, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { REQUEST } from '@nestjs/core';
import { FastifyRequest } from 'fastify';
import { IPaginationOptions, paginate, Pagination } from 'nestjs-typeorm-paginate';
import { AuditLog } from './entities/audit.entity';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';

/*
 * Implementation of AuditService
 */

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
    @Inject(REQUEST) private readonly request: FastifyRequest,


  ) {}

  /**
   * Log a basic audit event asynchronously
   */
  async logAuditEvent(
    action: AuditActionEnum,
    entityType: string,
    entityId: any,
    description: string,
    performedBy: string,
  ): Promise<void> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = action;
      auditLog.entityType = entityType;
      auditLog.entityId = entityId;
      auditLog.description = description;
      auditLog.performedBy = performedBy;
      auditLog.timestamp = new Date();

      this.enrichWithRequestContext(auditLog);

      // Save asynchronously without waiting
      setImmediate(async () => {
        try {
          await this.auditLogRepository.save(auditLog);
          this.logger.debug(`Audit event logged: ${action} - ${description} by ${performedBy}`);
        } catch (error) {
          this.logger.error('Failed to save audit event:', error);
        }
      });
    } catch (error) {
      this.logger.error(`Failed to log audit event: ${error.message}`);
    }
  }

  /**
   * Log audit event with old and new values
   */
  async logAuditEventWithChanges(
    action: AuditActionEnum,
    entityType: string,
    entityId: any,
    description: string,
    performedBy: string,
    oldValues?: string,
    newValues?: string,
  ): Promise<void> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = action;
      auditLog.entityType = entityType;
      auditLog.entityId = entityId;
      auditLog.description = description;
      auditLog.performedBy = performedBy;
      auditLog.oldValues = oldValues;
      auditLog.newValues = newValues;
      auditLog.module = 'SYSTEM';
      auditLog.severity = 'INFO';
      auditLog.timestamp = new Date();

      this.enrichWithRequestContext(auditLog);

      setImmediate(async () => {
        try {
          await this.auditLogRepository.save(auditLog);
          this.logger.debug(
            `Audit event with changes logged: ${action} - ${description} by ${performedBy}`,
          );
        } catch (error) {
          this.logger.error('Failed to save audit event with changes:', error);
        }
      });
    } catch (error) {
      this.logger.error(`Failed to log audit event with changes: ${error.message}`);
    }
  }

  /**
   * Log system event
   */
  async logSystemEvent(description: string, severity: string = 'INFO'): Promise<void> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = AuditActionEnum.SYSTEM_EVENT;
      auditLog.entityType = 'SYSTEM';
      auditLog.description = description;
      auditLog.performedBy = 'SYSTEM';
      auditLog.severity = severity;
      auditLog.module = 'SYSTEM';
      auditLog.timestamp = new Date();

      setImmediate(async () => {
        try {
          await this.auditLogRepository.save(auditLog);
          this.logger.debug(`System event logged: ${description}`);
        } catch (error) {
          this.logger.error('Failed to save system event:', error);
        }
      });
    } catch (error) {
      this.logger.error(`Failed to log system event: ${error.message}`);
    }
  }

  /**
   * Log authentication event
   */
  async logAuthenticationEvent(
    username: string,
    action: string,
    success: boolean,
    ipAddress: string,
  ): Promise<void> {
    try {
      const auditAction = success ? AuditActionEnum.LOGIN : AuditActionEnum.LOGIN_FAILED;
      const description = `${action} ${success ? 'successful' : 'failed'}`;

      const auditLog = new AuditLog();
      auditLog.action = auditAction;
      auditLog.entityType = 'USER';
      auditLog.description = description;
      auditLog.performedBy = username;
      auditLog.ipAddress = ipAddress;
      auditLog.success = success;
      auditLog.module = 'SECURITY_EVENT';
      auditLog.severity = success ? 'INFO' : 'WARN';
      auditLog.timestamp = new Date();

      setImmediate(async () => {
        try {
          await this.auditLogRepository.save(auditLog);
          this.logger.debug(`Authentication event logged: ${description} for user ${username}`);
        } catch (error) {
          this.logger.error('Failed to save authentication event:', error);
        }
      });
    } catch (error) {
      this.logger.error(`Failed to log authentication event: ${error.message}`);
    }
  }

  /**
   * Log security event
   */
  async logSecurityEvent(
    username: string,
    eventType: string,
    ipAddress: string,
    details: string,
  ): Promise<AuditLog | null> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = this.mapSecurityEventToAction(eventType);
      auditLog.entityType = 'SECURITY_EVENT';
      auditLog.entityName = eventType;
      auditLog.description = this.buildSecurityEventDescription(eventType, username, details);
      auditLog.performedBy = username || 'SYSTEM';
      auditLog.timestamp = new Date();
      auditLog.ipAddress = ipAddress;
      auditLog.module = 'SECURITY';
      auditLog.severity = this.getSecurityEventSeverity(eventType);
      auditLog.additionalData = details;

      // Mark as failed for security failure events
      if (this.isSecurityFailureEvent(eventType)) {
        auditLog.success = false;
        auditLog.errorMessage = details;
      }

      const savedLog = await this.auditLogRepository.save(auditLog);
      this.logger.debug(
        `Security event logged: ${eventType} for user ${username} from IP ${ipAddress}`,
      );
      return savedLog;
    } catch (error) {
      this.logger.error(
        `Failed to log security event: ${eventType} for user ${username} from IP ${ipAddress}`,
        error,
      );
      return null;
    }
  }

  /**
   * Log audit event with full context
   */
  async logAuditEventWithContext(
    action: AuditActionEnum,
    entityType: string,
    entityId: any,
    entityName: string,
    description: string,
    performedBy: string,
    sessionId?: string,
    ipAddress?: string,
    userAgent?: string,
    requestUrl?: string,
    httpMethod?: string,
    oldValues?: string,
    newValues?: string,
    severity: string = 'INFO',
    additionalData?: string,
  ): Promise<AuditLog | null> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = action;
      auditLog.entityType = entityType;
      auditLog.entityId = entityId;
      auditLog.entityName = entityName;
      auditLog.description = description;
      auditLog.performedBy = performedBy;
      auditLog.sessionId = sessionId;
      auditLog.ipAddress = ipAddress;
      auditLog.userAgent = userAgent;
      auditLog.requestUrl = requestUrl;
      auditLog.httpMethod = httpMethod;
      auditLog.oldValues = oldValues;
      auditLog.newValues = newValues;
      auditLog.severity = severity;
      auditLog.module = 'SYSTEM';
      auditLog.additionalData = additionalData;
      auditLog.timestamp = new Date();

      const savedLog = await this.auditLogRepository.save(auditLog);
      this.logger.debug(`Detailed audit event logged: ${action} - ${description}`);
      return savedLog;
    } catch (error) {
      this.logger.error(`Failed to log detailed audit event: ${action} - ${description}`, error);
      return null;
    }
  }

  /**
   * Log transaction event
   */
  async logTransactionEvent(
    transactionId: string,
    agentId: string,
    eventType: string,
    description: string,
    performedBy: string,
    success: boolean,
  ): Promise<AuditLog | null> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = AuditActionEnum.TRANSACTION_VALIDATION;
      auditLog.entityType = 'TRANSACTION';
      auditLog.entityName = transactionId;
      auditLog.description = description;
      auditLog.performedBy = performedBy || 'SYSTEM';
      auditLog.timestamp = new Date();
      auditLog.module = 'TRANSACTION_VALIDATION';
      auditLog.severity = success ? 'INFO' : 'WARN';
      auditLog.success = success;
      auditLog.additionalData = JSON.stringify({
        transactionId,
        agentId,
        eventType,
      });

      if (!success) {
        auditLog.errorMessage = description;
      }

      const savedLog = await this.auditLogRepository.save(auditLog);
      this.logger.debug(
        `Transaction event logged: ${eventType} for transaction ${transactionId} by agent ${agentId}`,
      );
      return savedLog;
    } catch (error) {
      this.logger.error(
        `Failed to log transaction event: ${eventType} for transaction ${transactionId}`,
        error,
      );
      return null;
    }
  }

  /**
   * Log user action
   */
  async logUserAction(
    username: string,
    action: string,
    resource: string,
    details?: string,
  ): Promise<AuditLog | null> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = AuditActionEnum.USER_ACTION;
      auditLog.entityType = 'USER_ACTION';
      auditLog.entityName = resource;
      auditLog.description = `User ${username} performed ${action} on ${resource}`;
      auditLog.performedBy = username;
      auditLog.timestamp = new Date();
      auditLog.module = 'USER_MANAGEMENT';
      auditLog.severity = 'INFO';
      auditLog.additionalData = details;

      const savedLog = await this.auditLogRepository.save(auditLog);
      this.logger.debug(`User action logged: ${username} performed ${action} on ${resource}`);
      return savedLog;
    } catch (error) {
      this.logger.error(
        `Failed to log user action: ${username} performed ${action} on ${resource}`,
        error,
      );
      return null;
    }
  }

  /**
   * Log data access
   */
  async logDataAccess(
    username: string,
    resource: string,
    operation: string,
    recordId: string,
  ): Promise<AuditLog | null> {
    try {
      const auditLog = new AuditLog();
      auditLog.action = AuditActionEnum.DATA_ACCESS;
      auditLog.entityType = resource;
      auditLog.entityName = recordId;
      auditLog.description = `User ${username} performed ${operation} on ${resource} (ID: ${recordId})`;
      auditLog.performedBy = username;
      auditLog.timestamp = new Date();
      auditLog.module = 'DATA_ACCESS';
      auditLog.severity = 'INFO';
      auditLog.additionalData = JSON.stringify({
        operation,
        resource,
        recordId,
      });

      const savedLog = await this.auditLogRepository.save(auditLog);
      this.logger.debug(
        `Data access logged: ${username} performed ${operation} on ${resource} (ID: ${recordId})`,
      );
      return savedLog;
    } catch (error) {
      this.logger.error(
        `Failed to log data access: ${username} performed ${operation} on ${resource} (ID: ${recordId})`,
        error,
      );
      return null;
    }
  }

  /**
   * Get paginated audit logs
   */
  async getAuditLogs(options: IPaginationOptions): Promise<Pagination<any>> {
    this.logger.debug('Fetching audit logs with pagination');

    const queryBuilder = this.auditLogRepository
      .createQueryBuilder('audit')
      .orderBy('audit.timestamp', 'DESC');

    const paginatedResult = await paginate<AuditLog>(queryBuilder, options);

    return paginatedResult;
  }

  /**
   * Get audit logs by user
   */
  async getAuditLogsByUser(email: string, options: IPaginationOptions): Promise<Pagination<any>> {
    this.logger.debug(`Fetching audit logs for user: ${email}`);

    const queryBuilder = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.performedBy = :email', { email })
      .orderBy('audit.timestamp', 'DESC');

    const paginatedResult = await paginate<AuditLog>(queryBuilder, options);

    return paginatedResult;
  }

  /**
   * Get audit logs by entity
   */
  async getAuditLogsByEntity(
    entityType: string,
    entityId: any,
    options: IPaginationOptions,
  ): Promise<Pagination<any>> {
    this.logger.debug(`Fetching audit logs for entity: ${entityType} - ${entityId}`);

    const queryBuilder = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.entityType = :entityType', { entityType })
      .andWhere('audit.entityId = :entityId', { entityId })
      .orderBy('audit.timestamp', 'DESC');

    const paginatedResult = await paginate<AuditLog>(queryBuilder, options);

    return paginatedResult;
  }

  /**
   * Get audit logs by action
   */
  async getAuditLogsByAction(
    action: AuditActionEnum,
    options: IPaginationOptions,
  ): Promise<Pagination<any>> {
    this.logger.debug(`Fetching audit logs for action: ${action}`);

    const queryBuilder = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.action = :action', { action })
      .orderBy('audit.timestamp', 'DESC');

    const paginatedResult = await paginate<AuditLog>(queryBuilder, options);

    return paginatedResult;
  }

  /**
   * Get audit logs by date range
   */
  async getAuditLogsByDateRange(
    startDate: Date,
    endDate: Date,
    options: IPaginationOptions,
  ): Promise<Pagination<any>> {
    this.logger.debug(`Fetching audit logs between ${startDate} and ${endDate}`);

    const queryBuilder = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.timestamp BETWEEN :startDate AND :endDate', { startDate, endDate })
      .orderBy('audit.timestamp', 'DESC');

    const paginatedResult = await paginate<AuditLog>(queryBuilder, options);

    return paginatedResult;
  }

  /**
   * Search audit logs
   */
  async searchAuditLogs(searchTerm: string, options: IPaginationOptions): Promise<Pagination<any>> {
    this.logger.debug(`Searching audit logs with term: ${searchTerm}`);

    const queryBuilder = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.description ILIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
      .orWhere('audit.performedBy ILIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
      .orWhere('audit.entityType ILIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
      .orderBy('audit.timestamp', 'DESC');

    const paginatedResult = await paginate<AuditLog>(queryBuilder, options);

    return paginatedResult;
  }

  /**
   * Get audit statistics
   */
  async getAuditStatistics(): Promise<any> {
    const stats: Record<string, any> = {};

    // Overall statistics
    stats.totalAuditLogs = await this.auditLogRepository.count();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    stats.todayAuditLogs = await this.auditLogRepository.count({
      where: { timestamp: MoreThan(todayStart) },
    });

    stats.failedActions = await this.auditLogRepository.count({
      where: { success: false },
    });

    // Statistics by action
    const actionStats = await this.auditLogRepository
      .createQueryBuilder('audit')
      .select('audit.action', 'action')
      .addSelect('COUNT(*)', 'count')
      .groupBy('audit.action')
      .getRawMany();

    stats.byAction = actionStats.reduce((acc, curr) => {
      acc[curr.action] = parseInt(curr.count);
      return acc;
    }, {});

    // Top users by activity (top 10)
    const userStats = await this.auditLogRepository
      .createQueryBuilder('audit')
      .select('audit.performedBy', 'user')
      .addSelect('COUNT(*)', 'count')
      .where('audit.performedBy IS NOT NULL')
      .groupBy('audit.performedBy')
      .orderBy('COUNT(*)', 'DESC')
      .limit(10)
      .getRawMany();

    stats.topUsers = userStats.reduce((acc, curr) => {
      acc[curr.user] = parseInt(curr.count);
      return acc;
    }, {});

    return stats;
  }

  /**
   * Export audit logs (returns filename)
   */
  async exportAuditLogs(startDate: Date, endDate: Date): Promise<string> {
    this.logger.log(`Exporting audit logs between ${startDate} and ${endDate}`);

    // Implementation would generate CSV or Excel export
    // For now, return a placeholder filename
    return `audit_logs_export_${Date.now()}.csv`;
  }

  /**
   * Mark audit event as failed
   */
  async markAuditEventAsFailed(auditId: number, errorMessage: string): Promise<void> {
    try {
      const auditLog = await this.auditLogRepository.findOne({ where: { id: auditId } });
      if (auditLog) {
        auditLog.success = false;
        auditLog.errorMessage = errorMessage;
        await this.auditLogRepository.save(auditLog);
        this.logger.debug(`Marked audit event ${auditId} as failed: ${errorMessage}`);
      }
    } catch (error) {
      this.logger.error(`Failed to mark audit event ${auditId} as failed`, error);
    }
  }

  /**
   * Get security events
   */
  async getSecurityEvents(options: IPaginationOptions): Promise<Pagination<any>> {
    const queryBuilder = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.module = :module', { module: 'SECURITY' })
      .orderBy('audit.timestamp', 'DESC');

    const paginatedResult = await paginate<AuditLog>(queryBuilder, options);

    return paginatedResult;
  }

  /**
   * Get recent failed logins
   */
  async getRecentFailedLogins(username: string, hours: number): Promise<any[]> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const failedLogins = await this.auditLogRepository.find({
      where: {
        performedBy: username,
        action: AuditActionEnum.LOGIN_FAILED,
        timestamp: MoreThan(since),
      },
      order: { timestamp: 'DESC' },
    });

    return failedLogins;
  }

  /**
   * Get login attempts by IP
   */
  async getLoginAttemptsByIp(ipAddress: string, hours: number): Promise<any[]> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const loginAttempts = await this.auditLogRepository.find({
      where: {
        ipAddress,
        action: AuditActionEnum.LOGIN,
        timestamp: MoreThan(since),
      },
      order: { timestamp: 'DESC' },
    });

    return loginAttempts;
  }

  /**
   * Get failed login count
   */
  async getFailedLoginCount(username: string, hours: number): Promise<number> {
    const failedLogins = await this.getRecentFailedLogins(username, hours);
    return failedLogins.length;
  }

  /**
   * Clean old audit logs
   */
  async cleanOldAuditLogs(retentionDays: number): Promise<void> {
    this.logger.log(`Cleaning audit logs older than ${retentionDays} days`);

    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    const result = await this.auditLogRepository
      .createQueryBuilder()
      .delete()
      .where('timestamp < :cutoffDate', { cutoffDate })
      .execute();

    this.logger.log(`Deleted ${result.affected} old audit log entries`);
  }


  // Private helper methods

  /**
   * Enrich audit log with request context
   */
  private enrichWithRequestContext(auditLog: AuditLog): void {
    try {
      if (this.request) {
        auditLog.userAgent = this.request.headers['user-agent'] || 'unknown';
        auditLog.ipAddress = this.getClientIpAddress(this.request);
        auditLog.requestUrl = this.request.url;
        auditLog.httpMethod = this.request.method;
        auditLog.sessionId = this.request.id;
      }
    } catch (error) {
      this.logger.debug(`Could not enrich audit log with request context: ${error.message}`);
    }
  }

  /**
   * Extract client IP address from request
   */
  getClientIpAddress(request: FastifyRequest): string {
    const headerNames = [
      'x-forwarded-for',
      'x-real-ip',
      'proxy-client-ip',
      'wl-proxy-client-ip',
      'http-x-forwarded-for',
      'http-x-forwarded',
      'http-x-cluster-client-ip',
      'http-client-ip',
      'http-forwarded-for',
      'http-forwarded',
      'http-via',
      'remote-addr',
    ];

    for (const header of headerNames) {
      const ip = request.ip;
      if (ip && ip.length !== 0 && ip.toLowerCase() !== 'unknown') {
        return ip.split(',')[0].trim();
      }
    }

    return request.ip || request.host || 'unknown';
  }

  /**
   * Map security event type to audit action
   */
  private mapSecurityEventToAction(eventType: string): AuditActionEnum {
    switch (eventType.toUpperCase()) {
      case 'LOGIN_SUCCESS':
      case 'LOGIN_FAILURE':
        return AuditActionEnum.LOGIN;
      case 'LOGOUT_SUCCESS':
      case 'LOGOUT_ALL_SESSIONS':
        return AuditActionEnum.LOGOUT;
      case 'TOKEN_REFRESH_SUCCESS':
      case 'TOKEN_REFRESH_FAILURE':
        return AuditActionEnum.TOKEN_REFRESH;
      case 'OAUTH2_LOGIN_SUCCESS':
      case 'OAUTH2_LOGIN_FAILURE':
      case 'OAUTH2_SUCCESS_HANDLER':
      case 'OAUTH2_SUCCESS_HANDLER_ERROR':
      case 'OAUTH2_AUTHENTICATION_FAILURE':
        return AuditActionEnum.OAUTH2_LOGIN;
      case 'PASSWORD_CHANGE':
      case 'PASSWORD_RESET':
        return AuditActionEnum.PASSWORD_CHANGE;
      case 'ACCOUNT_LOCKED':
      case 'ACCOUNT_UNLOCKED':
        return AuditActionEnum.ACCOUNT_STATUS_CHANGE;
      default:
        return AuditActionEnum.SECURITY_EVENT;
    }
  }

  /**
   * Build security event description
   */
  private buildSecurityEventDescription(
    eventType: string,
    username: string,
    details: string,
  ): string {
    switch (eventType.toUpperCase()) {
      case 'LOGIN_SUCCESS':
        return `Successful login for user: ${username}`;
      case 'LOGIN_FAILURE':
        return `Failed login attempt for user: ${username} - ${details}`;
      case 'LOGOUT_SUCCESS':
        return `User ${username} logged out successfully`;
      case 'LOGOUT_ALL_SESSIONS':
        return `User ${username} logged out from all sessions`;
      case 'TOKEN_REFRESH_SUCCESS':
        return `Token refreshed successfully for user: ${username}`;
      case 'TOKEN_REFRESH_FAILURE':
        return `Token refresh failed for user: ${username} - ${details}`;
      case 'OAUTH2_LOGIN_SUCCESS':
        return `OAuth2 login successful for user: ${username}`;
      case 'OAUTH2_LOGIN_FAILURE':
        return `OAuth2 login failed for user: ${username} - ${details}`;
      case 'PASSWORD_CHANGE':
        return `Password changed for user: ${username}`;
      case 'ACCOUNT_LOCKED':
        return `Account locked for user: ${username} - ${details}`;
      case 'ACCOUNT_UNLOCKED':
        return `Account unlocked for user: ${username}`;
      default:
        return `Security event: ${eventType} for user: ${username} - ${details}`;
    }
  }

  /**
   * Get security event severity
   */
  private getSecurityEventSeverity(eventType: string): string {
    switch (eventType.toUpperCase()) {
      case 'LOGIN_FAILURE':
      case 'TOKEN_REFRESH_FAILURE':
      case 'OAUTH2_LOGIN_FAILURE':
      case 'OAUTH2_AUTHENTICATION_FAILURE':
      case 'ACCOUNT_LOCKED':
        return 'WARN';
      case 'OAUTH2_SUCCESS_HANDLER_ERROR':
        return 'ERROR';
      default:
        return 'INFO';
    }
  }

  /**
   * Check if security event is a failure event
   */
  private isSecurityFailureEvent(eventType: string): boolean {
    const upperEventType = eventType.toUpperCase();
    return (
      upperEventType.includes('FAILURE') ||
      upperEventType.includes('ERROR') ||
      upperEventType.includes('LOCKED')
    );
  }
}
