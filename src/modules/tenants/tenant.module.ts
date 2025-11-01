import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module';
import { UsersModule } from '../users/users.module';
import { Tenant } from './entities/tenant.entity';
import { Membership } from './entities/membership.entity';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { TenantController } from './controllers/tenants.controller';
import { TenantService } from './services/tenant.service';
import { MembershipService } from './services/membership.service';
import { MembershipController } from './controllers/membership.controller';
import { ApiKeysController } from './controllers/apikey.controller';
import { ApiKeysService } from './services/apikey.service';
import { MembershipPermissionService } from './services/membership-permission.service';
import { MembershipRoleService } from './services/membership-roles.service';
import { ApiKey } from './entities/apikey.entity';
import { MembershipRole } from './entities/membership-roles.entity';
import { MembershipPermission } from './entities/membership-permissions.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Tenant, Membership, MembershipRole, MembershipPermission, ApiKey]),
    AuditModule,
    UsersModule,
    NotificationsModule,
  ],
  controllers: [TenantController, MembershipController, ApiKeysController],
  providers: [
    TenantService,
    MembershipService,
    ApiKeysService,
    MembershipRoleService,
    MembershipPermissionService,
  ],
  exports: [
    TenantService,
    MembershipService,
    ApiKeysService,
    MembershipRoleService,
    MembershipPermissionService,
  ],
})
export class TenantsModule {}
