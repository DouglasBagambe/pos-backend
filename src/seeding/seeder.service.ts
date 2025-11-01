import { UserService } from 'src/modules/users/services/users.service';
import { roles, permissions } from './roles';
import { users } from './users';
import { MembershipRoleService } from 'src/modules/tenants/services/membership-roles.service';
import { MembershipPermissionService } from 'src/modules/tenants/services/membership-permission.service';
import { Injectable, Logger } from '@nestjs/common';

/**
 * 🌱 Master Seeder
 */
@Injectable()
export class SeederService {
  private readonly logger = new Logger(SeederService.name);

  constructor(
    private readonly permissionsService: MembershipPermissionService,
    private readonly rolesService: MembershipRoleService,
    private readonly usersService: UserService,
  ) {}

  async run() {
    this.logger.log('🌱 Starting initial seeding...');

    /** 1️⃣ Seed permissions */
    this.logger.log('🔄 Seeding permissions...');
    await this.permissionsService.create(permissions);
    this.logger.log('✅ Permissions seeded successfully.');

    /** 2️⃣ Seed roles */
    this.logger.log('🔄 Seeding roles...');
    await this.rolesService.create(roles);
    this.logger.log('✅ Roles seeded successfully.');

    /** 3️⃣ Seed super admin user */
    this.logger.log('🔄 Seeding users...');

    for (const user of users) {
      const existing = await this.usersService.findByEmail(user.email);
      if (existing) {
        this.logger.warn(`User ${user.email} already exists, skipping.`);
        continue;
      }

      await this.usersService.create(user);
      this.logger.log(`✅ Users seeded successfully.`);
    }

    this.logger.log('✅ Initial seeding completed successfully!');
  }
}
