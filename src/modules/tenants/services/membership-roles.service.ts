// src/modules/tenants/services/role.service.ts
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { MembershipRole } from '../entities/membership-roles.entity';
import { CreateRoleDto, UpdateRoleDto } from '../dto/membership-role.dto';
import { AssignPermissionsDto } from '../dto/membership-permissions.dto';
import { MembershipPermissionService } from './membership-permission.service';
import {
  MembershipPermissionsEnum,
  MembershipRoleEnum,
} from 'src/commons/shared/enums/tenants.enums';

@Injectable()
export class MembershipRoleService {
  constructor(
    @InjectRepository(MembershipRole)
    private readonly roleRepository: Repository<MembershipRole>,
    private readonly permissionService: MembershipPermissionService,
  ) {}

  /**
   * Create one or many roles (bulk-safe and duplicate-tolerant)
   */
  async create(
    createRoleDto: CreateRoleDto | CreateRoleDto[],
  ): Promise<MembershipRole[]> {
    const roles = Array.isArray(createRoleDto)
      ? createRoleDto
      : [createRoleDto];

    if (roles.length === 0) return [];

    // Normalize names (trim + lowercase if you want case-insensitivity)
    const names = roles.map((r) => r.name.trim());

    // 1️⃣ Check for existing roles
    const existingRoles = await this.roleRepository.find({
      where: { name: In(names) },
    });

    const existingNames = new Set(existingRoles.map((r) => r.name));

    // 2️⃣ Filter out roles that already exist
    const newRoles = roles.filter((r) => !existingNames.has(r.name));

    if (newRoles.length === 0) {
      // All already exist
      return existingRoles;
    }

    // 3️⃣ Fetch and validate permissions for each new role
    const roleEntities: MembershipRole[] = [];
    for (const r of newRoles) {
      const permissionIds = r.permissionIds || [];

      const permissions =
        await this.permissionService.findByIdsOrNames(permissionIds);

      if (permissions.length !== permissionIds.length) {
        throw new NotFoundException(
          `One or more permissions not found for role '${r.name}'`,
        );
      }

      const role = this.roleRepository.create({
        name: r.name.trim() as MembershipRoleEnum,
        description: r.description,
        permissions,
      });
      roleEntities.push(role);
    }

    // 4️⃣ Bulk insert (safe ignore on duplicates)
    await this.roleRepository
      .createQueryBuilder()
      .insert()
      .into(MembershipRole)
      .values(roleEntities)
      .orIgnore() // Postgres/MySQL safe: ignores existing roles
      .execute();

    // 5️⃣ Return all matching roles (both existing + newly created)
    return await this.roleRepository.find({
      where: { name: In(names) },
      relations: ['permissions'],
    });
  }

  /**
   * Find role by ID
   */
  async findById(id: number): Promise<MembershipRole> {
    const role = await this.roleRepository.findOne({
      where: { id },
      relations: ['permissions', 'members'],
    });

    if (!role) {
      throw new NotFoundException(`MembershipRole with ID '${id}' not found`);
    }

    return role;
  }

  /**
   * Find role by name
   */
  async findByName(name: MembershipRoleEnum): Promise<MembershipRole> {
    const role = await this.roleRepository.findOne({
      where: { name },
      relations: ['permissions'],
    });

    if (!role) {
      throw new NotFoundException(`MembershipRole '${name}' not found`);
    }

    return role;
  }

  /**
   * Find roles by IDs
   */
  async findByIds(ids: number[]): Promise<MembershipRole[]> {
    return await this.roleRepository.find({
      where: { id: In(ids) },
      relations: ['permissions'],
    });
  }

  async findByIdsOrNames(idsOrNames: (number | string)[]): Promise<MembershipRole[]> {
    if (!idsOrNames || idsOrNames.length === 0) return [];

    const ids = idsOrNames.filter((v): v is number => typeof v === 'number');
    const names = idsOrNames.filter((v): v is string => typeof v === 'string');

    const where: any[] = [];
    if (ids.length > 0) where.push({ id: In(ids) });
    if (names.length > 0) where.push({ name: In(names) });

    return this.roleRepository.find({
      where,
      select: ['id', 'name', 'description'],
      relations: ['permissions'],
    });
  }

  /**
   * Find all roles
   */
  async findAll(): Promise<MembershipRole[]> {
    return await this.roleRepository.find({
      relations: ['permissions'],
      order: { name: 'ASC' },
    });
  }

  /**
   * Update role
   */
  async update(
    id: number | string,
    updateRoleDto: UpdateRoleDto,
  ): Promise<MembershipRole> {
    let role: MembershipRole;
    if (typeof id === 'string') {
      role = await this.findById(parseInt(id, 10));
    } else {
      role = await this.findById(id);
    }

    // Update permissions if provided
    if (updateRoleDto.permissionIds) {
      const permissions = await this.permissionService.findByIdsOrNames(
        updateRoleDto.permissionIds,
      );
      if (permissions.length !== updateRoleDto.permissionIds.length) {
        throw new NotFoundException('One or more permissions not found');
      }
      role.permissions = permissions;
    }

    Object.assign(role, {
      ...updateRoleDto,
      permissionIds: undefined, // Remove from assignment
    });

    return await this.roleRepository.save(role);
  }

  /**
   * Assign permissions to role
   */
  async assignPermissions(
    roleId: number,
    assignPermissionsDto: AssignPermissionsDto,
  ): Promise<MembershipRole> {
    const role = await this.findById(roleId);

    const permissions = await this.permissionService.findByIdsOrNames(
      assignPermissionsDto.permissionIds,
    );

    if (permissions.length !== assignPermissionsDto.permissionIds.length) {
      throw new NotFoundException('One or more permissions not found');
    }

    role.permissions = permissions;

    return await this.roleRepository.save(role);
  }

  /**
   * Add permissions to role (append, don't replace)
   */
  async addPermissions(
    roleId: number,
    permissionIds: MembershipPermissionsEnum[] | number[],
  ): Promise<MembershipRole> {
    const role = await this.findById(roleId);

    const newPermissions =
      await this.permissionService.findByIdsOrNames(permissionIds);

    if (newPermissions.length !== permissionIds.length) {
      throw new NotFoundException('One or more permissions not found');
    }

    // Get existing permission IDs
    const existingPermissionIds = new Set(role.permissions.map((p) => p.id));

    // Add only new permissions
    const permissionsToAdd = newPermissions.filter(
      (p) => !existingPermissionIds.has(p.id),
    );

    role.permissions = [...role.permissions, ...permissionsToAdd];

    return await this.roleRepository.save(role);
  }

  /**
   * Remove permissions from role
   */
  async removePermissions(
    roleId: number,
    permissionIds: number[],
  ): Promise<MembershipRole> {
    const role = await this.findById(roleId);

    const permissionIdsSet = new Set(permissionIds);

    role.permissions = role.permissions.filter(
      (p) => !permissionIdsSet.has(p.id),
    );

    return await this.roleRepository.save(role);
  }

  /**
   * Delete role
   */
  async delete(id: number): Promise<void> {
    const role = await this.findById(id);

    // Check if role is assigned to any members
    if (role.members && role.members.length > 0) {
      throw new ConflictException(
        'Cannot delete role that is assigned to members',
      );
    }

    await this.roleRepository.remove(role);
  }

  /**
   * Get role with member count
   */
  async getRoleStats(roleId: number) {
    const role = await this.findById(roleId);

    return {
      id: role.id,
      name: role.name,
      description: role.description,
      permissionCount: role.permissions.length,
      memberCount: role.members ? role.members.length : 0,
      permissions: role.permissions.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
      })),
    };
  }
}
