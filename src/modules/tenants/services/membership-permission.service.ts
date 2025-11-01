// src/modules/tenants/services/permission.service.ts
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { MembershipPermission } from '../entities/membership-permissions.entity';
import { CreatePermissionDto } from '../dto/membership-permissions.dto';
import { MembershipPermissionsEnum } from 'src/commons/shared/enums/tenants.enums';

@Injectable()
export class MembershipPermissionService {
  constructor(
    @InjectRepository(MembershipPermission)
    private readonly permissionRepository: Repository<MembershipPermission>,
  ) {}

  /**
   * Create one or many permissions (safely ignores duplicates)
   */
  async create(
    createPermissionDto: CreatePermissionDto | CreatePermissionDto[],
  ): Promise<MembershipPermission[]> {
    const permissions = Array.isArray(createPermissionDto)
      ? createPermissionDto
      : [createPermissionDto];

    if (permissions.length === 0) return [];

    // Normalize names (trim, lowercase if needed)
    const names = permissions.map((p) =>
      p.name.trim().replace(/[^a-zA-Z0-9._-]/g, ''),
    );

    // Step 1: Fetch existing permissions by name
    const existing = await this.permissionRepository.find({
      where: { name: In(names) },
    });

    const existingNames = new Set(existing.map((e) => e.name));

    // Step 2: Filter new ones
    const newPermissions = permissions.filter(
      (p) => !existingNames.has(p.name),
    );

    if (newPermissions.length > 0) {
      // Step 3: Use bulk insert with conflict handling (Postgres)
      await this.permissionRepository
        .createQueryBuilder()
        .insert()
        .into(MembershipPermission)
        .values(newPermissions)
        .orIgnore() // 👈 skips duplicates automatically
        .execute();
    }

    // Step 4: Return all relevant permissions (both old + new)
    return await this.permissionRepository.find({
      where: { name: In(names) },
    });
  }

  /**
   * Find permission by ID
   */
  async findById(id: number): Promise<MembershipPermission> {
    const permission = await this.permissionRepository.findOne({
      where: { id },
    });

    if (!permission) {
      throw new NotFoundException(`MembershipPermission with ID '${id}' not found`);
    }

    return permission;
  }

  /**
   * Find permission by name
   */
  async findByName(name: MembershipPermissionsEnum): Promise<MembershipPermission> {
    const permission = await this.permissionRepository.findOne({
      where: { name },
    });

    if (!permission) {
      throw new NotFoundException(`MembershipPermission '${name}' not found`);
    }

    return permission;
  }

  /**
   * Find permissions by IDs
   */
  async findByIds(ids: number[]): Promise<MembershipPermission[]> {
    return await this.permissionRepository.find({
      where: { id: In(ids) },
    });
  }

  /**
   * Find permissions by names
   */
  async findByNames(names: string[]): Promise<MembershipPermission[]> {
    return await this.permissionRepository.find({
      where: { name: In(names) },
    });
  }

  async findByIdsOrNames(
    idsOrNames: (number | string)[],
  ): Promise<MembershipPermission[]> {
    if (!idsOrNames || idsOrNames.length === 0) return [];

    const ids = idsOrNames.filter((v): v is number => typeof v === 'number');
    const names = idsOrNames.filter((v): v is string => typeof v === 'string');

    const where: any[] = [];
    if (ids.length > 0) where.push({ id: In(ids) });
    if (names.length > 0) where.push({ name: In(names) });

    return this.permissionRepository.find({
      where,
      select: ['id', 'name', 'description'],
    });
  }

  /**
   * Find all permissions
   */
  async findAll(): Promise<MembershipPermission[]> {
    return await this.permissionRepository.find({
      order: { name: 'ASC' },
    });
  }

  /**
   * Get permissions grouped by domain
   */
  async getGroupedPermissions() {
    const permissions = await this.findAll();

    const grouped: Record<string, MembershipPermission[]> = {};

    permissions.forEach((permission) => {
      const [domain] = permission.name.split('.');

      if (!grouped[domain]) {
        grouped[domain] = [];
      }

      grouped[domain].push(permission);
    });

    return grouped;
  }

  /**
   * Delete permission
   */
  async delete(id: number): Promise<void> {
    const permission = await this.findById(id);
    await this.permissionRepository.remove(permission);
  }
}
