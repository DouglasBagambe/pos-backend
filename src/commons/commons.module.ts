import { Module, Global } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { UsersModule } from 'src/modules/users/users.module';
import { TransformInterceptor } from './interceptors/transform.interceptor';
import { AuditInterceptor } from './interceptors/audit.interceptor';
import { AuditModule } from 'src/modules/audit/audit.module';
import { NotificationModule } from 'src/modules/notification/notification.module';
import { RedisService } from './utils/redis.service';
import { MetricsService } from './utils/metrics.service';
import { TokenRefreshInterceptor } from './interceptors/refresh-token.interceptor';
import { JwtAuthGuard } from './guards/auth.guard';
import { HttpLoggingInterceptor } from './interceptors/http.interceptor';

@Global()
@Module({
  imports: [UsersModule, AuditModule, NotificationModule],
  providers: [
    RedisService,
    MetricsService,
  ],
  exports: [RedisService, MetricsService, JwtAuthGuard],
})
export class CommonsModule {}
