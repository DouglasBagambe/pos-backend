import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Role } from '../entities/role.entity';
import { Repository, In } from 'typeorm';
import { Permission } from '../entities/permissions.entity';
import { UserRole } from 'src/commons/shared/enums/user-role.enum';
import { PermissionEnum } from 'src/commons/shared/enums/permissions.enum';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permRepo: Repository<Permission>,
  ) {}

  // Get a role by name with its permissions
  async findByName(name: UserRole): Promise<Role> {
    const role = await this.roleRepo.findOne({
      where: { name },
      relations: ['permissions'],
    });
    if (!role) throw new NotFoundException(`Role ${name} not found`);
    return role;
  }

  // Get all roles with permissions
  async findAll(): Promise<Role[]> {
    return this.roleRepo.find({ relations: ['permissions'] });
  }

  // Create role and link permissions by their codes
  async createRoleWithPermissions(
    name: UserRole,
    description: string,
    permissionCodes: string[],
  ): Promise<Role> {
    const exists = await this.roleRepo.findOne({ where: { name } });
    if (exists) throw new ConflictException(`Role ${name} already exists`);

    const permissions = await this.permRepo.findBy({
      code: In(permissionCodes),
    });

    const newRole = this.roleRepo.create({
      name,
      description,
      permissions,
    });

    return this.roleRepo.save(newRole);
  }

  // Create role if not exists — supports permission linking by code
  async createIfNotExists(roleData: {
    name: UserRole;
    description: string;
    permissions: (number | PermissionEnum)[];
  }): Promise<Role> {
    const exists = await this.roleRepo.findOne({ where: { name: roleData.name } });
    if (exists) return exists;

    const permissions = await this.permRepo.findBy({
      code: In(roleData.permissions),
    });

    const newRole = this.roleRepo.create({
      name: roleData.name,
      description: roleData.description,
      permissions,
    });

    return this.roleRepo.save(newRole);
  }
}