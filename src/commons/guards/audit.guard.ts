import {
    Injectable,
    CanActivate,
    ExecutionContext,
    ForbiddenException,
  } from '@nestjs/common';
  import { Reflector } from '@nestjs/core';
  import { FastifyRequest } from 'fastify'
import { AuditService } from 'src/modules/audit/audit.service';
  
  @Injectable()
  export class AuditGuard implements CanActivate {
    constructor(
      private readonly auditService: AuditService,
      private readonly reflector: Reflector,
    ) {}
  
    async canActivate(context: ExecutionContext): Promise<boolean> {
      const request = context.switchToHttp().getRequest<FastifyRequest>();
      const user = request.user as any;
  
      if (!user) {
        return true; // Let auth guard handle authentication
      }
  
      // Check for suspicious activity (example: too many failed logins)
      const failedLoginCount = await this.auditService.getFailedLoginCount(
        user.username,
        1, // Last hour
      );
  
      if (failedLoginCount > 5) {
        await this.auditService.logSecurityEvent(
          user.username,
          'SUSPICIOUS_ACTIVITY',
          this.auditService.getClientIpAddress(request),
          `User has ${failedLoginCount} failed logins in the last hour`,
        );
        throw new ForbiddenException('Account temporarily locked due to suspicious activity');
      }
  
      return true;
    }
  
  }