import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserController } from './controllers/users.controller';
import { UserService } from './services/users.service';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { RolesService } from './services/role.service';
import { PermissionsService } from './services/permission.service';
import { RoleController } from './controllers/role.controller';
import { PermissionController } from './controllers/permission.controller';
import { Permission } from './entities/permissions.entity';
import { LoginAttemptEntity } from './entities/login-attempts.entity';
import { LoginAttemptService } from './services/login-attempt.service';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role, Permission, LoginAttemptEntity]), AuditModule],
  controllers: [UserController, RoleController, PermissionController],
  providers: [UserService, RolesService, PermissionsService, LoginAttemptService],
  exports: [TypeOrmModule, UserService, RolesService, PermissionsService, LoginAttemptService],
})
export class UsersModule {}
