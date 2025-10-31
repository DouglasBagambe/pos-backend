import { Module, Global } from "@nestjs/common";
import { UsersModule } from "src/modules/users/users.module";
import { AuditModule } from "src/modules/audit/audit.module";
import { NotificationsModule } from "src/notifications/notifications.module";
import { MetricsService } from "./utils/metrics.service";

@Global()
@Module({
  imports: [UsersModule, AuditModule, NotificationsModule],
  providers: [MetricsService],
  exports: [MetricsService],
})
export class CommonsModule {}
