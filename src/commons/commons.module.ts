import { Module, Global } from '@nestjs/common';
import { UsersModule } from 'src/modules/users/users.module';
import { AuditModule } from 'src/modules/audit/audit.module';
import { NotificationModule } from 'src/modules/notification/notification.module';
import { RedisService } from './utils/redis.service';
import { MetricsService } from './utils/metrics.service';
import { JwtAuthGuard } from './guards/auth.guard';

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
