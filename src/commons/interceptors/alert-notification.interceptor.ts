import {
    Injectable,
    NestInterceptor,
    ExecutionContext,
    CallHandler,
  } from '@nestjs/common';
  import { Observable } from 'rxjs';
  import { tap } from 'rxjs/operators';
import { NotificationService } from 'src/modules/notification/services/notification.service';
  
  @Injectable()
  export class AlertNotificationInterceptor implements NestInterceptor {
    constructor(
      private readonly notificationService: NotificationService,
    ) {}
  
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
      const request = context.switchToHttp().getRequest();
      const method = request.method;
      const url = request.url;
  
      return next.handle().pipe(
        tap(async (result) => {
          // Send notifications for high-priority alerts
          if (method === 'POST' && url.includes('/alerts')) {
            if (result?.severity === 'HIGH' || result?.severity === 'CRITICAL') {
              await this.notificationService.sendAlertNotification({
                alertId: result.alertId,
                orderId: result.orderId,
                severity: result.severity,
                reason: result.reason,
                triggeredAt: result.triggeredAt,
              });
            }
          }
  
          // Send notifications for escalated alerts
          if (method === 'PATCH' && url.includes('/escalate')) {
            await this.notificationService.sendEscalationNotification({
              alertId: result.alertId,
              orderId: result.orderId,
              escalatedBy: result.updatedBy,
            });
          }
        }),
      );
    }
  }
  