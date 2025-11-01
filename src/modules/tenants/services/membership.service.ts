import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, FindOptionsWhere, Brackets } from 'typeorm';
import { Membership } from '../entities/membership.entity';
import {
  AddMembershipDto,
  UpdateMembershipDto,
  FilterMembershipDto,
} from '../dto/membership.dto';
import { TenantService } from './tenant.service';
import { MembershipRoleService } from './membership-roles.service';
import { User } from 'src/modules/users/entities/user.entity';
import {
  MembershipPermissionsEnum,
  MembershipRoleEnum,
  MembershipStatus,
} from 'src/commons/shared/enums/tenants.enums';
import { MembershipRole } from '../entities/membership-roles.entity';
import { UserService } from 'src/modules/users/services/users.service';

@Injectable()
export class MembershipService {
  constructor(
    @InjectRepository(Membership)
    private readonly membershipRepository: Repository<Membership>,
    private readonly userService: UserService,
    private readonly tenantService: TenantService,
    private readonly roleService: MembershipRoleService,
  ) {}

  /**
   * Add a member to a tenant
   */
  async addMembership(
    addMembershipDto: AddMembershipDto,
    createdBy: string,
  ): Promise<Membership> {
    const { userId, tenantId, roleIds, ...memberData } = addMembershipDto;

    // Check if user exists
    const user = await this.userService.findById(userId);
    if (!user) {
      throw new NotFoundException(`User with ID '${userId}' not found`);
    }

    // Check if tenant exists
    const tenant = await this.tenantService.findById(tenantId);
    if (!tenant) {
      throw new NotFoundException(`Tenant with ID '${tenantId}' not found`);
    }

    // Check if member already exists
    const existingMembership = await this.membershipRepository.findOne({
      where: { userId, tenantId },
    });

    if (existingMembership) {
      throw new ConflictException(`User is already a member of this tenant`);
    }

    // Check tenant capacity
    const canAdd = await this.tenantService.canAddUser(tenantId);
    if (!canAdd) {
      throw new BadRequestException('Tenant has reached maximum user capacity');
    }

    // Fetch roles
    const roles = await this.roleService.findByIdsOrNames(roleIds);
    if (roles.length !== roleIds.length) {
      throw new NotFoundException('One or more roles not found');
    }

    // Create member
    const member = this.membershipRepository.create({
      userId,
      tenantId,
      ...memberData,
      roles,
      status: MembershipStatus.ACTIVE,
      createdBy,
    });

    const savedMembership = await this.membershipRepository.save(member);

    // Increment tenant user count
    await this.tenantService.incrementUserCount(tenantId);

    return await this.findById(savedMembership.id);
  }

  /**
   * Find member by ID
   */
  async findById(id: string): Promise<Membership> {
    const member = await this.membershipRepository.findOne({
      where: { id },
      relations: ['user', 'tenant', 'roles', 'roles.permissions'],
    });

    if (!member) {
      throw new NotFoundException(`Membership with ID '${id}' not found`);
    }

    return member;
  }

  /**
   * Find member by user ID and tenant ID
   */
  async findByUserAndTenant(
    userId: string,
    tenantId: string,
  ): Promise<Membership> {
    const member = await this.membershipRepository.findOne({
      where: { userId, tenantId },
      relations: ['user', 'tenant', 'roles', 'roles.permissions'],
    });

    if (!member) {
      throw new NotFoundException(
        `Membership not found for user '${userId}' in tenant '${tenantId}'`,
      );
    }

    return member;
  }

  /**
   * Find all members with filters
   */
  async findAll(filterDto: FilterMembershipDto) {
    const { tenantId, status, department, search, page, limit } = filterDto;

    const queryBuilder = this.membershipRepository
      .createQueryBuilder('member')
      .leftJoinAndSelect('member.user', 'user')
      .leftJoinAndSelect('member.tenant', 'tenant')
      .leftJoinAndSelect('member.roles', 'roles');

    // Apply filters
    if (tenantId) {
      queryBuilder.andWhere('member.tenantId = :tenantId', { tenantId });
    }

    if (status) {
      queryBuilder.andWhere('member.status = :status', { status });
    }

    if (department) {
      queryBuilder.andWhere('member.department = :department', { department });
    }

    // Search
    if (search) {
      queryBuilder.andWhere(
        '(user.firstname ILIKE :search OR user.lastname ILIKE :search OR user.email ILIKE :search OR member.jobTitle ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    // Pagination
    const skip = (page - 1) * limit;
    queryBuilder.skip(skip).take(limit);

    // Sorting
    queryBuilder.orderBy('member.createdAt', 'DESC');

    const [members, total] = await queryBuilder.getManyAndCount();

    return {
      data: members,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get all members of a tenant
   */
  async getMemberships(tenantId: string) {
    return await this.membershipRepository.find({
      where: { tenantId },
      relations: ['user', 'roles', 'roles.permissions'],
    });
  }

  /**
   * Get all tenants a user is a member of
   */
  async getUserMemberships(userId: string) {
    return await this.membershipRepository.find({
      where: { userId },
      relations: ['tenant', 'roles', 'roles.permissions'],
    });
  }

  /**
   * Update member
   */
  async update(
    id: string,
    updateMembershipDto: UpdateMembershipDto,
    updatedBy: string,
  ): Promise<Membership> {
    const member = await this.findById(id);

    // Update roles if provided
    if (updateMembershipDto.roleIds) {
      const roles = await this.roleService.findByIdsOrNames(
        updateMembershipDto.roleIds,
      );
      if (roles.length !== updateMembershipDto.roleIds.length) {
        throw new NotFoundException('One or more roles not found');
      }
      member.roles = roles;
    }

    // Update other fields
    Object.assign(member, {
      ...updateMembershipDto,
      roleIds: undefined, // Remove roleIds from assignment
      updatedBy,
    });

    return await this.membershipRepository.save(member);
  }

  /**
   * Assign roles to member
   */
  async assignRoles(
    memberId: string,
    roleIds: (MembershipRoleEnum | number)[],
    assignedBy: string,
  ): Promise<Membership> {
    const member = await this.findById(memberId);

    const roles = await this.roleService.findByIdsOrNames(roleIds);
    if (roles.length !== roleIds.length) {
      throw new NotFoundException('One or more roles not found');
    }

    member.roles = roles;
    member.updatedBy = assignedBy;

    return await this.membershipRepository.save(member);
  }

  /**
   * Activate member
   */
  async activate(id: string, activatedBy: string): Promise<Membership> {
    const member = await this.findById(id);

    if (member.status === MembershipStatus.ACTIVE) {
      throw new BadRequestException('Membership is already active');
    }

    member.status = MembershipStatus.ACTIVE;
    member.updatedBy = activatedBy;

    return await this.membershipRepository.save(member);
  }

  /**
   * Suspend member
   */
  async suspend(id: string, suspendedBy: string): Promise<Membership> {
    const member = await this.findById(id);

    if (member.status === MembershipStatus.SUSPENDED) {
      throw new BadRequestException('Membership is already suspended');
    }

    member.status = MembershipStatus.SUSPENDED;
    member.updatedBy = suspendedBy;

    return await this.membershipRepository.save(member);
  }

  /**
   * Remove member from tenant
   */
  async remove(id: string, removedBy: string): Promise<void> {
    const member = await this.findById(id);

    // Soft delete
    member.softDelete();
    member.updatedBy = removedBy;
    await this.membershipRepository.save(member);

    // Decrement tenant user count
    await this.tenantService.decrementUserCount(member.tenantId);
  }

  /**
   * Check if member has a specific permission
   */
  async hasPermission(
    memberId: string,
    permissionName: MembershipPermissionsEnum,
  ): Promise<boolean> {
    const member = await this.findById(memberId);

    // Check if any of the member's roles has the permission
    return member.roles.some((role) =>
      role.permissions.some((permission) => permission.name === permissionName),
    );
  }

  /**
   * Get all permissions for a member
   */
  async getMembershipPermissions(memberId: string): Promise<string[]> {
    const member = await this.findById(memberId);

    const permissions = new Set<string>();

    member.roles.forEach((role) => {
      role.permissions.forEach((permission) => {
        permissions.add(permission.name);
      });
    });

    return Array.from(permissions);
  }

  /**
   * Check if member has any of the specified permissions
   */
  async hasAnyPermission(
    memberId: string,
    permissionNames: MembershipPermissionsEnum[],
  ): Promise<boolean> {
    const memberPermissions = await this.getMembershipPermissions(memberId);

    return permissionNames.some((permission) =>
      memberPermissions.includes(permission),
    );
  }

  async isTenantAdmin(userId: string, tenantId: string): Promise<boolean> {
    const memberships = await this.membershipRepository.findOne({
      where: { userId, tenantId },
      relations: ['roles'],
    });

    if (!memberships) return false;

    // Check if any of the roles is 'admin'
    return memberships.roles.some(
      (role) => role.name === MembershipRoleEnum.BRANCH_MANAGER,
    );
  }

  async isMember(userId: string, tenantId: string): Promise<boolean> {
    const memberships = await this.membershipRepository.findOne({
      where: { userId, tenantId },
      relations: ['roles'],
    });

    if (!memberships) return false;

    // Check if any of the roles is 'admin'
    return true;
  }

  async isOwner(
    where: FindOptionsWhere<Membership>,
  ): Promise<Membership | null> {
    return this.membershipRepository.findOne({
      where: { ...where, isOwner: true, status: MembershipStatus.ACTIVE },
      relations: ['roles'],
    });
  }

  /**
   * Check if member has all of the specified permissions
   */
  async hasAllPermissions(
    memberId: string,
    permissionNames: MembershipPermissionsEnum[],
  ): Promise<boolean> {
    const memberPermissions = await this.getMembershipPermissions(memberId);

    return permissionNames.every((permission) =>
      memberPermissions.includes(permission),
    );
  }

  /**
   * Update last accessed timestamp
   */
  async updateLastAccessed(memberId: string): Promise<void> {
    await this.membershipRepository.update(memberId, {
      lastAccessedAt: new Date(),
    });
  }

  /**
   * Get users by tenant ID (for tenant admins)
   */
  async getUsersByTenant(
    tenantId: string,
    filters?: {
      page?: number;
      limit?: number;
      search?: string;
      status?: MembershipStatus;
    },
  ): Promise<{ members: any[]; total: number }> {
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    const skip = (page - 1) * limit;

    const qb = this.membershipRepository
      .createQueryBuilder('member')
      .leftJoin('member.user', 'user')
      .leftJoin('member.roles', 'role')
      .where('member.tenantId = :tenantId', { tenantId });

    // filters
    if (filters?.status) {
      qb.andWhere('member.status = :status', { status: filters.status });
    }

    if (filters?.search) {
      qb.andWhere(
        `(user.firstname ILIKE :search 
          OR user.lastname ILIKE :search 
          OR user.email ILIKE :search 
          OR user.username ILIKE :search)`,
        { search: `%${filters.search}%` },
      );
    }

    // ✅ Select only required fields
    qb.select([
      'member.id AS membership_id',
      'member.isOwner AS is_owner',
      'member.status AS status',
      'member.jobTitle AS job_title',
      'member.department AS department',
      'member.lastAccessedAt AS last_accessed_at',
      'member.createdAt AS joined_at',
      'user.id AS user_id',
      'user.firstname AS firstname',
      'user.lastname AS lastname',
      'user.email AS email',
      'user.phoneNumber AS phone_number',
      'user.username AS username',

      'role.name AS role_name',
    ]);

    qb.orderBy('member.createdAt', 'DESC').offset(skip).limit(limit);

    const [rows, total] = await Promise.all([qb.getRawMany(), qb.getCount()]);

    // Group roles if user has many
    const members = Object.values(
      rows.reduce((acc, row) => {
        const key = row.user_id;
        if (!acc[key]) {
          acc[key] = {
            userId: row.user_id,
            firstname: row.firstname,
            lastname: row.lastname,
            email: row.email,
            username: row.username,
            jobTitle: row.job_title,
            department: row.department,
            isOwner: row.is_owner,
            status: row.status,
            lastAccessedAt: row.last_accessed_at,
            roles: [],
          };
        }
        if (row.role_name) acc[key].roles.push(row.role_name);
        return acc;
      }, {}),
    );

    return { members, total };
  }

  /**
   * Get user's role in a specific tenant
   */
  async getUserTenantRoles(
    userId: string,
    tenantId: string,
  ): Promise<MembershipRole[] | null> {
    const membership = await this.membershipRepository.findOne({
      where: { userId, tenantId },
      relations: ['roles'],
    });

    return membership?.roles || null;
  }

  /**
   * Check if user has specific role in tenant
   */
  async hasRoleInTenant(
    userId: string,
    tenantId: string,
    idsOrNames: (string | number)[],
  ): Promise<boolean> {
    if (!idsOrNames?.length) return false;

    const ids = idsOrNames.filter((v): v is number => typeof v === 'number');
    const names = idsOrNames.filter((v): v is string => typeof v === 'string');

    const qb = this.membershipRepository
      .createQueryBuilder('member')
      .leftJoin('member.roles', 'role')
      .where('member.userId = :userId', { userId })
      .andWhere('member.tenantId = :tenantId', { tenantId })
      .andWhere(
        new Brackets((qb2) => {
          if (ids.length) qb2.orWhere('role.id IN (:...ids)', { ids });
          if (names.length) qb2.orWhere('role.name IN (:...names)', { names });
          qb2.orWhere('member.isOwner = true');
        }),
      );

    const match = await qb.getOne();
    return !!match;
  }
}
