import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from '../../modules/audit/audit.service';
import {
  AUDIT_LOG_KEY,
  AuditLogMetadata,
} from '../decorators/audit-log.decorator';
import { ActorType } from '../shared/enums/user.enums';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const auditMetadata = this.reflector.get<AuditLogMetadata>(
      AUDIT_LOG_KEY,
      context.getHandler(),
    );

    if (!auditMetadata) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const params = request.params;
    const body = request.body;

    return next.handle().pipe(
      tap(async () => {
        try {
          await this.auditService.log({
            actorId: user?.id || 'anonymous',
            actorType: user ? ActorType.USER : ActorType.SYSTEM,
            actorIp: request.ip,
            userAgent: request.headers['user-agent'],
            requestId: request.id || request.headers['x-request-id'],
            sessionId: request.cookies?.session_id,
            actionType: auditMetadata.action,
            resourceType: auditMetadata.resourceType,
            resourceId: params.id || params.tenantId || 'unknown',
            namespace: body.namespace || params.namespace,
            mfaVerified: user?.mfaVerified || false,
          });
        } catch (error) {
          console.error('Failed to create audit log:', error);
        }
      }),
    );
  }
}
