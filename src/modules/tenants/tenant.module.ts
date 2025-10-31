import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { TenantMembershipService } from "./services/tenant-membership.service";
import { TenantMembershipController } from "./controllers/tenants-membership.controller";
import { UsersModule } from "../users/users.module";
import { Tenant } from "./entities/tenant.entity";
import { TenantMember } from "./entities/tenant-member.entity";
import { NotificationsModule } from "src/notifications/notifications.module";
import { TenantsController } from "./controllers/tenants.controller";
import { TenantsService } from "./services/tenant.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([Tenant, TenantMember]),
    AuditModule,
    UsersModule,
    NotificationsModule,
  ],
  controllers: [TenantsController, TenantMembershipController],
  providers: [TenantsService, TenantMembershipService],
  exports: [TenantsService, TenantMembershipService],
})
export class TenantsModule {}
