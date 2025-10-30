import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { FastifyRequest } from 'fastify';
import { throwError } from 'rxjs';
import { AuditService } from 'src/modules/audit/audit.service';
import { AUDIT_LOG_KEY } from '../decorators/audit-log.decorator';
import { AuditActionEnum } from '../shared/enums/audit.enums';
import { User } from 'src/modules/users/entities/user.entity';

interface AuditConfig {
  action?: AuditActionEnum;
  entityType?: string;
  entityId?: string;
  entityName?: string;
  description?: string;
}


@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly auditService: AuditService,
    private readonly reflector: Reflector, // Make sure this is properly injected
  ) {
    // Add validation to ensure dependencies are injected
    if (!this.auditService) {
      throw new Error('AuditService not injected properly');
    }
    if (!this.reflector) {
      throw new Error('Reflector not injected properly');
    }
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    console.log()
    try {
      // Safe reflector usage with null check
      const auditConfig: AuditConfig | undefined = this.reflector?.get(
        AUDIT_LOG_KEY,
        context.getHandler(),
      );

      if (!auditConfig) {
        return next.handle();
      }

      const request = context.switchToHttp().getRequest<FastifyRequest>();
      const authenticatedUser: User = context.getArgByIndex(0)['user'];
      const startTime = Date.now();  


      // console.log('AuditInterceptor: Intercepting request', authenticatedUser);

      return next.handle().pipe(
        tap({
          next: (result) => {
            this.logAuditEvent(
              auditConfig,
              request,
              authenticatedUser,
              true,
              null,
              startTime,
              result,
            ).catch((error) => {
              this.logger.error('Failed to log successful audit event:', error);
            });
          },
          error: (error) => {
            this.logAuditEvent(
              auditConfig,
              request,
              authenticatedUser,
              false,
              error,
              startTime,
              null,
            ).catch((auditError) => {
              this.logger.error('Failed to log error audit event:', auditError);
            });
          },
        }),
        catchError((error) => {
          // Ensure errors are still propagated
          return throwError(() => error);
        }),
      );
    } catch (error) {
      this.logger.error('Error in AuditInterceptor:', error);
      // Return the original handler if interceptor fails
      return next.handle();
    }
  }


  private async logAuditEvent(
    auditConfig: AuditConfig,
    request: FastifyRequest,
    authenticatedUser: any,
    success: boolean,
    error: any,
    startTime: number,
    result: any,
  ): Promise<void> {
    try {
      const duration = Date.now() - startTime;
      const method = request.method || 'UNKNOWN';
      const url = request.url || 'UNKNOWN';
      
      const description = success
        ? auditConfig.description || `${method} ${url} - Success`
        : `${auditConfig.description || `${method} ${url}`} - Failed: ${error?.message || 'Unknown error'}`;

      // Safely extract entity ID from request params
      const entityId = auditConfig.entityId || 
        this.extractEntityId(request.params) || 
        request.params || 
        'N/A';

      // Format user information for audit log
      const performedBy = authenticatedUser
        ? `${authenticatedUser.getDisplayName()} (ID: ${authenticatedUser.id || 'Unknown'}). (Email: ${authenticatedUser.email || 'Unknown'})`
        : 'Anonymous User';

      // Prepare comprehensive audit metadata
      const auditMetadata = {
        duration,
        statusCode: success ? 200 : error?.status || 500,
        errorMessage: error?.message,
        user: {
          id: authenticatedUser.id,
          name: authenticatedUser.name,
          email: authenticatedUser.email,
          username: authenticatedUser.username,
          phone: authenticatedUser.phone,
          roles: authenticatedUser.roles,
          isAuthenticated: authenticatedUser.isAuthenticated,
        },
        request: {
          userAgent: request.headers?.['user-agent'],
          referer: request.headers?.referer,
          contentType: request.headers?.['content-type'],
          requestId: request.id,
        },
        timestamp: new Date().toISOString(),
      };

      // Call the audit service with comprehensive information
      await this.auditService.logAuditEventWithContext(
        auditConfig.action || AuditActionEnum.USER_ACTION,
        auditConfig.entityType || 'HTTP_REQUEST',
        entityId,
        auditConfig.entityName || url,
        description,
        performedBy, // Formatted user string for compatibility
        request.id || 'N/A',
        this.getClientIp(request),
        (request.headers?.['user-agent'] as string) || 'unknown',
        url,
        method,
        this.sanitizeRequestBody(request.body),
        success ? this.sanitizeResponse(result) : null,
        success ? 'INFO' : 'ERROR',
        JSON.stringify(auditMetadata), // Rich metadata including full user info
      );

      // Log user action summary for debugging (optional)
      this.logger.debug(`Audit: ${authenticatedUser.displayName} ${auditConfig.action || 'performed action'} on ${auditConfig.entityType || 'entity'}`, {
        userId: authenticatedUser.id,
        action: auditConfig.action,
        entity: auditConfig.entityType,
        success,
        duration,
      });

    } catch (auditError) {
      // Log audit failure but don't affect the main request
      this.logger.error('Failed to log audit event:', {
        error: auditError,
        user: {
          id: authenticatedUser.id,
          name: authenticatedUser.name,
          email: authenticatedUser.email,
        },
        request: {
          method: request.method,
          url: request.url,
        },
      });
    }
  }

  private extractEntityId(params: any): string | null {
    if (!params || typeof params !== 'object') {
      return null;
    }

    // Common ID field names
    const idFields = ['id', 'userId', 'alertId', 'reportId', 'entityId'];
    
    for (const field of idFields) {
      if (params[field]) {
        return String(params[field]);
      }
    }

    // If no common fields, return the first value
    const values = Object.values(params);
    return values.length > 0 ? String(values[0]) : null;
  }

  private getClientIp(request: FastifyRequest): string {
    // Priority order for IP detection
    const forwardedFor = request.headers?.['x-forwarded-for'] as string;
    const realIp = request.headers?.['x-real-ip'] as string;
    const remoteAddress = request.socket?.remoteAddress;
    const connectionRemoteAddress = (request as any).connection?.remoteAddress;

    if (forwardedFor) {
      // X-Forwarded-For can contain multiple IPs, take the first one
      return forwardedFor.split(',')[0].trim();
    }

    return realIp || 
           remoteAddress || 
           connectionRemoteAddress || 
           request.hostname || 
           'unknown';
  }

  private sanitizeRequestBody(body: any): string | null {
    if (!body) return null;

    try {
      // Create a copy to avoid modifying the original
      const sanitized = { ...body };

      // Remove sensitive fields
      const sensitiveFields = [
        'password',
        'token',
        'secret',
        'key',
        'auth',
        'authorization',
        'cookie',
        'session',
      ];

      sensitiveFields.forEach(field => {
        if (field in sanitized) {
          sanitized[field] = '[REDACTED]';
        }
      });

      return JSON.stringify(sanitized);
    } catch (error) {
      this.logger.warn('Failed to sanitize request body:', error);
      return '[SANITIZATION_FAILED]';
    }
  }

  private sanitizeResponse(result: any): string | null {
    if (!result) return null;

    try {
      // Limit response size to prevent large payloads in audit logs
      const maxSize = 1000; // characters
      const stringified = JSON.stringify(result);
      
      if (stringified.length > maxSize) {
        return `${stringified.substring(0, maxSize)}... [TRUNCATED]`;
      }

      return stringified;
    } catch (error) {
      this.logger.warn('Failed to sanitize response:', error);
      return '[SANITIZATION_FAILED]';
    }
  }
}