import { UserService } from "src/modules/users/services/users.service";
import { permissions } from "./permissions";
import { roles } from "./roles";
import { users } from "./users";
import { RolesService } from "src/modules/users/services/role.service";
import { PermissionsService } from "src/modules/users/services/permission.service";
import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name)

  constructor(
    private readonly rolesService: RolesService,
    private readonly permissionsService: PermissionsService,
    private readonly userService: UserService,
  ) {}

  async seedPermissions() {
    this.logger.log('seeding permissions')
    for (const permission of permissions) {
      await this.permissionsService.createIfNotExists(permission);
    }
    
  }

  async seedRoles() {
    this.logger.log('seeding roles')

    for (const role of roles) {
      await this.rolesService.createIfNotExists({
        ...role,
        permissions: [...role.permissions],
      });
  }
}

  async seedUsers() {
    this.logger.log('seeding users')

    for (const user of users) {
        await this.userService.create(user)
    }
  }

  async seedAll() {
    // await this.seedPermissions();
    // await this.seedRoles();
    await this.seedUsers();
  }
}
