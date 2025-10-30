import {
    Injectable,
    CanActivate,
    ExecutionContext,
    ForbiddenException,
  } from '@nestjs/common';
  import { FastifyRequest } from 'fastify';
import { AlertService } from 'src/modules/alerts/services/alerts.service';
import { User } from 'src/modules/users/entities/user.entity';
import { UserRole } from '../shared/enums/user-role.enum';
  
  
  @Injectable()
  export class AlertAccessGuard implements CanActivate {
    constructor(private readonly alertService: AlertService) {}
  
    async canActivate(context: ExecutionContext): Promise<boolean> {
      const request = context.switchToHttp().getRequest<FastifyRequest>();
      const user = request.user as User;
      const alertId = parseInt(request.params['id']);
  
      if (!alertId) {
        return true; // Not applicable for non-specific alert operations
      }
  
      try {
        const alert = await this.alertService.findOne(alertId);
        
        // Super admins and admins can access all alerts
        if (user.roles?.some(role => ['SUPER_ADMIN', 'ADMIN'].includes(role.name))) {
          return true;
        }
  
        // Case managers can access alerts in their jurisdiction
        if (user.roles?.some(role => role.name === UserRole.FINANCE_OFFICER)) {
          // Add business logic to check jurisdiction
          return true;
        }
  
        // Analysts can access non-sensitive alerts
        if (user.roles?.some(role => role.name ===UserRole.AUDITOR)) {
          return alert.severity !== 'CRITICAL';
        }
  
        return false;
      } catch (error) {
        throw new ForbiddenException('Access denied to this alert');
      }
    }
  }
  