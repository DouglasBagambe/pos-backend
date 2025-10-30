import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  ConflictException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';

import { CreateUserDto, UpdateUserDto } from '../dtos/user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, IsNull, LessThanOrEqual } from 'typeorm';
import { User } from '../entities/user.entity';
import * as bcrypt from 'bcryptjs';
import { UserRole } from 'src/commons/shared/enums/user-role.enum';
import { Role } from '../entities/role.entity';
import { PermissionsService } from './permission.service';
import { PermissionEnum } from 'src/commons/shared/enums/permissions.enum';
import { AuditService } from 'src/modules/audit/audit.service';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);
  private readonly baseUrl: string;
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,

    private readonly permissionService: PermissionsService,

    private readonly auditService: AuditService,

    private readonly mailService: MailerService,

    private readonly configService: ConfigService,
  ) {
    this.baseUrl = configService.get<string>('FRONTEND_URL')!;
  }

  // Create users (requires second admin to approve)
  async create(createUserDto: CreateUserDto): Promise<User> {
    try {
      // 0) Validate performer / normalize input
      const performedBy = createUserDto?.performedBy; // Expecting a User object (or at least { id, email, firstname, lastname })
      if (!performedBy?.id) {
        throw new BadRequestException('performedBy is required');
      }

      const email = (createUserDto.email ?? '').toLowerCase().trim();
      if (!email) throw new BadRequestException('Email is required');

      // 1) Must have at least ONE other active admin (excluding the creator)
      let approvers = await this.findAllAdmins(performedBy.id);
      approvers = approvers.filter(
        a => a.email?.toLowerCase() !== performedBy.email?.toLowerCase(),
      );
      if (!approvers.length) {
        throw new ConflictException(
          'Another admin is required to approve user creation. Please add more admins before creating a new user.',
        );
      }

      // 2) Uniqueness checks
      const existingUser = await this.userRepository.findOne({ where: [{ email }] });
      if (existingUser) {
        throw new ConflictException(`User with email ${email} already exists`);
      }
      if (createUserDto.phoneNumber) {
        const existingPhone = await this.userRepository.findOne({
          where: [{ phoneNumber: createUserDto.phoneNumber }],
        });
        if (existingPhone) {
          throw new ConflictException(
            `User with phone number ${createUserDto.phoneNumber} already exists`,
          );
        }
      }

      // 3) Resolve roles
      const allRoles = await this.roleRepository.find({ relations: ['permissions'] });
      if (!allRoles.length) throw new BadRequestException('No roles found');

      const roleIdMap = new Map<number, Role>(allRoles.map(r => [r.id, r]));
      const roleNameMap = new Map<string, Role>(allRoles.map(r => [r.name, r]));

      const resolveRoles = (idsOrNames: (number | string)[] = []) =>
        idsOrNames
          .map(x => (typeof x === 'number' ? roleIdMap.get(x) : roleNameMap.get(String(x))))
          .filter(Boolean) as Role[];

      const assignedRoles = resolveRoles(createUserDto.roles);
      if (!assignedRoles?.length) throw new NotFoundException('Roles cannot be empty');

      // Ensure each role has permissions (if that’s your invariant)
      for (const r of assignedRoles) {
        if (!r?.permissions?.length) {
          throw new NotFoundException(`Role "${r?.name}" has no permissions configured`);
        }
      }

      // 4) Extra permissions (exclude those already in roles)
      const viaRoles = new Set<string>();
      assignedRoles.forEach(r => r.permissions.forEach(p => viaRoles.add(p.code)));

      let extraPermissions = [];
      if (createUserDto.extraPermissions?.length) {
        const found = await this.permissionService.findByIdsOrCodes(createUserDto.extraPermissions);
        extraPermissions = found.filter(p => !viaRoles.has(p.code));
      }

      // 5) Hash password if provided
      const toSave: Partial<User> = {
        firstname: createUserDto.firstname?.trim(),
        lastname: createUserDto.lastname?.trim(),
        username: createUserDto.username?.trim(),
        email,
        phoneNumber: createUserDto.phoneNumber?.trim(),
        roles: assignedRoles,
        extraPermissions,
        // mark Pending until approval
        accountStatus: 'Pending',
        createdBy: performedBy.id,
        lastEditedBy: performedBy.id,
      };
      if (createUserDto.password) {
        toSave['password'] = bcrypt.hashSync(createUserDto.password);
      }

      // 6) Persist
      const newUser = this.userRepository.create(toSave);
      const saved = await this.userRepository.save(newUser);

      // 7) Audit + Security logs
      await this.auditService.logAuditEvent(
        AuditActionEnum.CREATE,
        'USER_CREATE',
        saved.getFullName?.() ?? saved.email,
        `Created user ${saved.getFullName?.() ?? saved.email} (Pending approval)`,
        performedBy.email,
      );
      this.auditService.logSecurityEvent(
        performedBy.email,
        AuditActionEnum.CREATE,
        (createUserDto as any)?.ipAddress ?? 'N/A',
        `${performedBy.getDisplayName?.() ?? performedBy.email} created user ${saved.getFullName?.() ?? saved.email} (Pending approval)`,
      );

      // 8) Notify approvers (email to come approve in-app)
      await this.notifyAdminsForApproval(
        approvers,
        'created',
        'User',
        {
          id: saved.id,
          name: `${saved.firstname ?? ''} ${saved.lastname ?? ''}`.trim() || saved.email,
          email: saved.email,
          status: saved.accountStatus,
        },
        performedBy,
        'New user created; approval required.',
        'USER_CREATE',
      );

      return saved;
    } catch (error) {
      this.logger.error('User creation failed:', error);
      // Normalize BadRequestException wrapping
      throw error instanceof BadRequestException ||
        error instanceof ConflictException ||
        error instanceof NotFoundException
        ? error
        : new BadRequestException(error?.message ?? 'Failed to create user');
    }
  }
  // Find all admins
  async findAllAdmins(excludedAdminId?: number): Promise<{ email: string; name: string }[]> {
    try {
      const qb = this.userRepository
        .createQueryBuilder('u')
        .innerJoin('u.roles', 'r')
        .where('u.accountStatus = :status', { status: 'Active' })
        .andWhere('r.name = :role', { role: UserRole.ADMIN })
        // return only what you need
        .select([
          'u.email AS email',
          `COALESCE(TRIM(CONCAT(u.firstname, ' ', u.lastname)), u.email) AS name`,
        ]);
      if (typeof excludedAdminId === 'number') {
        qb.andWhere('u.id != :userId', { userId: excludedAdminId });
      }

      // getRawMany returns { email: string; name: string }[]
      const approvers = await qb.getRawMany<{ email: string; name: string }>();
      return approvers; // [] if none
    } catch (error) {
      this.logger.error('Sorry, failed to find approvers for this action:', error);
      throw new InternalServerErrorException(
        'Sorry, failed to find approvers for this action',
        error,
      );
    }
  }

  // Find all admins
  async findAllFinanceManagers(excludedUserId?: number): Promise<
    {
      email: string;
      name: string;
    }[]
  > {
    try {
      const qb = this.userRepository
        .createQueryBuilder('u')
        .innerJoin('u.roles', 'r')
        .where('u.accountStatus = :status', { status: 'Active' })
        .andWhere('r.name = :role', { role: UserRole.FINANCE_MANAGER })
        // return only what you need
        .select([
          'u.email AS email',
          `COALESCE(TRIM(CONCAT(u.firstname, ' ', u.lastname)), u.email) AS name`,
        ]);
      if (typeof excludedUserId === 'number') {
        qb.andWhere('u.id != :userId', { userId: excludedUserId });
      }

      // getRawMany returns { email: string; name: string }[]
      const approvers = await qb.getRawMany<{ email: string; name: string }>();
      return approvers; // [] if none
    } catch (error) {
      this.logger.error('Sorry, failed to find approvers for this action:', error);
      throw new InternalServerErrorException(
        'Sorry, failed to find approvers for this action',
        error,
      );
    }
  }

  // Find all users with dynamic filters
  async findAll(user: User, params?: any): Promise<User[] | any> {
    try {
      const qb = this.userRepository
        .createQueryBuilder('user')
        .leftJoinAndSelect('user.roles', 'role')
        .where('user.deletedAt IS NULL')
        .andWhere('role.name != :superAdmin', { superAdmin: UserRole.SUPER_ADMIN });

      // Filtering by ID
      if (params?.id) {
        return await qb.andWhere('user.id = :id', { id: params.id }).getOne();
      }

      // Dynamic filters
      Object.keys(params || {}).forEach(key => {
        const value = params[key];
        if (value === undefined || value === null || ['page', 'limit'].includes(key)) return;

        switch (key) {
          case 'from':
            qb.andWhere('user.createdAt >= :from', { from: new Date(value) });
            break;
          case 'to':
            qb.andWhere('user.createdAt <= :to', { to: new Date(value) });
            break;
          case 'accountStatus':
            if (value !== 'all') {
              const statuses = value.includes(',')
                ? value.split(',').map((s: string) => s.trim())
                : [value];
              qb.andWhere('user.accountStatus IN (:...statuses)', { statuses });
            }
            break;
          case 'clientId':
            qb.andWhere('user.clientId = :clientId', { clientId: value });
            break;
          default:
            qb.andWhere(`user.${key} = :${key}`, { [key]: value });
        }
      });

      qb.orderBy('user.createdAt', 'DESC');
      return await qb.getMany();
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async findOne(userId: number): Promise<User> {
    try {
      const user = await this.userRepository.findOne({
        where: { id: userId },
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${userId} not found`);
      }
      return user;
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to find user with ID ${userId}: ${error.message}`,
      );
    }
  }

  async findByIds(ids: string[]): Promise<User[]> {
    if (!ids || ids.length === 0) {
      throw new NotFoundException('No IDs provided.');
    }

    const users = await this.userRepository.findBy({ id: In(ids) }); // TypeORM query

    if (!users || users.length === 0) {
      throw new NotFoundException('No users found with the provided IDs.');
    }

    return users;
  }

  // Update user roles(override existing role though it is a many-to-many relationship).
  // cabe list of UserRole or Role IDs

  async updateRoles(
    userId: number,
    roles: (UserRole | number)[],
    performedBy: User,
    ipAddress: string,
  ): Promise<User> {
    // 1) Fetch target user
    const user = await this.findOne(userId);
    if (!user) throw new NotFoundException(`User with ID ${userId} not found`);
    if (!performedBy?.id) {
      throw new BadRequestException('performedBy is required');
    }
    // 2) Resolve approvers (active admins), excluding creator and also excluding the current performer if present
    let approvers = await this.findAllAdmins(performedBy.id);
    approvers = approvers.filter(a => a.email?.toLowerCase() !== performedBy.email?.toLowerCase());
    if (!approvers.length) {
      throw new ConflictException(
        'Another admin is required to approve role update. Please add more admins before updating roles.',
      );
    }

    // 3) Resolve roles to Role entities
    const allRoles = await this.roleRepository.find({ relations: ['permissions'] });
    const byId = new Map<number, Role>(allRoles.map(r => [r.id, r]));
    const byName = new Map<string, Role>(allRoles.map(r => [r.name, r]));

    const assignedRoles = (roles ?? [])
      .map(r => (typeof r === 'number' ? byId.get(r) : byName.get(String(r))))
      .filter(Boolean) as Role[];

    if (!assignedRoles.length) throw new NotFoundException('Roles cannot be empty');

    // (Optional) No-op guard: if roles unchanged, skip write + still notify/require approval if you prefer
    const currentRoleNames = (user.roles ?? [])
      .map(r => r.name)
      .sort()
      .join(',');
    const nextRoleNames = assignedRoles
      .map(r => r.name)
      .sort()
      .join(',');
    const rolesActuallyChanged = currentRoleNames !== nextRoleNames;

    if (!rolesActuallyChanged) {
      // You can either return early OR still force approval. Here we return early to avoid extra churn.
      return user;
    }

    // 4) Persist change (set Pending until approval)
    user.roles = assignedRoles;
    user.accountStatus = 'Pending';
    const saved = await this.userRepository.save(user);

    // 5) Security + audit logs
    this.auditService.logSecurityEvent(
      performedBy.email,
      AuditActionEnum.UPDATE,
      ipAddress,
      `${performedBy.getDisplayName()} updated roles for user ${user.getFullName()}`,
    );

    await this.auditService.logAuditEvent(
      AuditActionEnum.UPDATE,
      'USER_ROLE_UPDATE',
      user.getFullName(),
      `Updated roles for user ${user.getFullName()}`,
      performedBy.email,
    );

    // 6) Notify approvers
    await this.notifyAdminsForApproval(
      approvers,
      'updated',
      'User',
      {
        id: saved.id,
        name: `${saved.firstname ?? ''} ${saved.lastname ?? ''}`.trim() || saved.email,
        email: saved.email,
        status: saved.accountStatus,
      },
      performedBy,
      'Roles updated; approval required.',
      'USER_ROLE_UPDATE',
    );

    return saved;
  }
  // update account status
  async updateAccountStatus(
    userId: number,
    status: string,
    performedBy: User,
    ipAddress: string,
  ): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['roles'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    } else if (user.roles.some(role => role.name === UserRole.SUPER_ADMIN)) {
      throw new ConflictException('Cannot change status of a super admin user');
    }
    //account status cannot be Updated to Active if pending, by the same user who created it
    if (user.accountStatus === 'Pending') {
      if (user.lastEditedBy === performedBy.id) {
        throw new ConflictException(
          'Cannot update account status from Pending to Active by the same user',
        );
      } else if ((user.lastEditedBy !== performedBy.id) ||(!user.lastEditedBy && user.createdBy !==performedBy.id)
       && status === 'Active') {
        user.activatedBy = performedBy.email;
        user.activatedAt = new Date();
        // Log audit event
        await this.auditService.logAuditEvent(
          AuditActionEnum.APPROVE,
          'RULE_CONFIGURATION',
          user.getFullName(),
          `Approved user creation: ${user.getFullName()}`,
          performedBy.email,
        );

        this.logger.log(`Approved user creation: ${user.getFullName()}`);
        this.auditService.logSecurityEvent(
          performedBy.email,
          AuditActionEnum.APPROVE,
          ipAddress,
          `${performedBy.getDisplayName()} approved user creation: ${user.getFullName()}`,
        );
      }
    }
    user.accountStatus = status;
    user.lastEditedBy = performedBy.id;

    try {
      return await this.userRepository.save(user);
    } catch (error) {
      this.logger.error(`Failed to update account status for user ${userId}: ${error.message}`);
      throw new BadRequestException(`Failed to update account status: ${error.message}`);
    }
  }

  async update(
    id: number,
    updateUserDto: UpdateUserDto,
    performedBy: User, // <— who is making the change
    ipAddress?: string,
    userEntity?: User, // optional: direct entity update passthrough
  ): Promise<User> {
    try {
      const approvers = await this.findAllAdmins(performedBy?.id);
      if (!approvers.length) {
        throw new ConflictException(
          'Another admin is required to approve user updates. Please add more admins before updating a user.',
        );
      }
      // Fast path: if caller passed a pre-mutated entity, just save it.
      if (userEntity) {
        const saved = await this.userRepository.save(userEntity);
        return this.findOne(saved.id);
      }

      const { roles, ...rest } = updateUserDto || {};

      // If roles are included, use the designated approval-aware path.
      if (roles && roles.length > 0) {
        return await this.updateRoles(id, roles, performedBy, ipAddress ?? 'N/A');
      }
      // Otherwise, proceed with a standard profile update:
      const user = await this.userRepository.findOne({
        where: { id },
        relations: ['roles', 'extraPermissions', 'loginAttempts'],
      });
      if (!user) throw new NotFoundException('User not found');

      // Strip null/undefined so we don’t overwrite with empty values
      Object.keys(rest).forEach(key => {
        const val = (rest as any)[key];
        if (val === undefined || val === null) delete (rest as any)[key];
      });

      // Hash password if provided
      if (rest.password) {
        (rest as any).password = bcrypt.hashSync(rest.password);
      }

      // Assign remaining fields
      // Object.assign(user, rest);
      // If no changes, return early
      const staged = await this.userRepository.preload({ ...user, ...rest });
      const saved = await this.userRepository.save(staged);

      // Audit + security logs for non-role updates
      await this.auditService.logAuditEvent(
        AuditActionEnum.UPDATE,
        'USER_PROFILE_UPDATE',
        saved.getFullName?.() ?? saved.email,
        `Updated user profile for ${saved.getFullName?.() ?? saved.email}`,
        performedBy?.email ?? 'system',
      );
      this.auditService.logSecurityEvent(
        performedBy?.email ?? 'system',
        AuditActionEnum.UPDATE,
        ipAddress ?? 'N/A',
        `${performedBy?.getDisplayName?.() ?? performedBy?.email ?? 'system'} updated user profile for ${saved.getFullName?.() ?? saved.email}`,
      );

      // Return the updated user
      // notify admins for approval
      await this.notifyAdminsForApproval(
        approvers,
        'updated',
        'User',
        {
          id: saved.id,
          name: `${saved.firstname ?? ''} ${saved.lastname ?? ''}`.trim() || saved.email,
          email: saved.email,
          status: saved.accountStatus,
        },
        performedBy,
        'User profile updated; approval required.',
        'USER_PROFILE_UPDATE',
      );
      return this.findOne(saved.id);
    } catch (error) {
      this.logger.error('User update failed:', error);
      throw new BadRequestException(
        'Failed to update user: ' + (error?.message ?? 'unknown error'),
      );
    }
  }

  async saveUpdatedUser(user: User): Promise<User> {
    try {
      return await this.userRepository.save(user);
    } catch (error) {
      this.logger.error('Failed to save updated user:', error);
      throw new BadRequestException('Failed to save updated user: ' + error.message);
    }
  }
  async remove(id: number): Promise<void> {
    try {
      const user = await this.userRepository.findOne({ where: { id }, relations: ['roles'] });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      // check if not super admin
      if (user.roles.some(role => role.name === UserRole.SUPER_ADMIN)) {
        throw new ConflictException('Cannot delete a super admin user');
      }
      await this.userRepository.softDelete(id);
    } catch (error) {
      throw new BadRequestException('Failed to delete user');
    }
  }

  async findByEmailOrTelephone(email?: string, phoneNumber?: string): Promise<User> {
    if (!email && !phoneNumber) {
      throw new BadRequestException('Either email or telephone must be provided');
    }

    const queryBuilder = this.userRepository.createQueryBuilder('user');
    if (email) {
      queryBuilder.where('user.email = :email', { email });
    }
    if (phoneNumber) {
      queryBuilder.orWhere('user.phoneNumber = :phoneNumber', { phoneNumber });
    }

    const user = await queryBuilder.addSelect('user.password').getOne();

    return user;
  }

  async findOneByEmail(email: string): Promise<User> {
    try {
      const user = await this.userRepository.findOne({ where: { email } });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      return user;
    } catch (error) {
      this.logger.log(`User with email ${email} not found`);
      return null;
    }
  }

  async findOneByPhone(phoneNumber: string): Promise<User> {
    try {
      const user = await this.userRepository.findOne({
        where: { phoneNumber },
      });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      return user;
    } catch (error) {
      throw new BadRequestException('Failed to find user by phone number');
    }
  }

  async findOneByEmailString(string: string): Promise<any> {
    try {
      // find the user where the given string is either the email, first or last name use ILike to make it case insensitive
      const user = await this.userRepository.findOne({
        where: [{ email: string }, { firstname: string }, { lastname: string }],
      });
      if (!user) {
        return null;
      }
      // this.logger.log(`User ${string} found for: ${string}`);
      return user;
    } catch (error) {
      this.logger.error(`Failed to find user ${string} by email or name`);
      return null;
    }
  }

  async findAuthUser(string: string): Promise<User> {
    try {
      const user = await this.userRepository.findOne({
        where: [{ email: string }],
        select: ['id', 'email', 'firstname', 'lastname', 'password', 'accountStatus'],
        relations: ['roles', 'roles.permissions', 'extraPermissions'],
      });

      if (!user) {
        this.logger.warn(`User ${string} not found`);
        return null;
      }
      this.logger.log(`User ${user.getDisplayName()} found for: ${string}`);
      return user;
    } catch (error) {
      this.logger.error(`User not found for ${string}: ${error.message}`);
      throw error;
    }
  }

  // Add extra permissions to a user
  public async addExtraPermissions(
    userId: number,
    permissionIdsOrCodes: (number | PermissionEnum)[],
  ): Promise<User> {
    const user = await this.findOne(userId);
    if (!user) throw new NotFoundException('User not found');

    // fetch permissions
    const permissions = await this.permissionService.findByIdsOrCodes(permissionIdsOrCodes);
    if (!permissions.length) throw new BadRequestException('No valid permissions found');

    // get all role-granted permissions
    const rolePermissions = new Set<string>();
    user.roles.forEach(role => role.permissions.forEach(p => rolePermissions.add(p.code)));

    // filter out those already in role permissions
    const uniquePermissions = permissions.filter(p => !rolePermissions.has(p.code));

    if (!uniquePermissions.length)
      throw new BadRequestException('All provided permissions already exist via user roles');

    // attach new extra permissions
    user.extraPermissions = [...user.extraPermissions, ...uniquePermissions];

    return await this.userRepository.save(user);
  }

  // Remove extra permissions from a user
  public async removeExtraPermissions(
    userId: number,
    permissionIdsOrCodes: (number | PermissionEnum)[],
  ): Promise<User> {
    const user = await this.findOne(userId);
    if (!user) throw new NotFoundException('User not found');

    user.extraPermissions = user.extraPermissions.filter(
      p => !permissionIdsOrCodes.includes(p.id) && !permissionIdsOrCodes.includes(p.code),
    );

    return await this.userRepository.save(user);
  }

  // Remove a user role; if no roles left → assign VIEWER by default
  public async removeUserRole(userId: number, roleName: UserRole): Promise<User> {
    const user = await this.findOne(userId);
    if (!user) throw new NotFoundException('User not found');

    const roleToRemove = user.roles.find(r => r.name === roleName);
    if (!roleToRemove) throw new NotFoundException('Role not assigned to user');

    // remove role
    user.roles = user.roles.filter(r => r.name !== roleName);

    // if no roles left, assign VIEWER role
    if (user.roles.length === 0) {
      const viewerRole = await this.roleRepository.findOne({ where: { name: UserRole.VIEWER } });
      if (!viewerRole)
        throw new InternalServerErrorException('VIEWER role not configured in system');
      user.roles.push(viewerRole);
    }

    return await this.userRepository.save(user);
  }
  async updateLastSeen(userId: number): Promise<void> {
    await this.userRepository.update(userId, {
      lastSeen: new Date(),
    });
  }

  async updateOnlineStatus(userId: number, isOnline: boolean): Promise<void> {
    await this.userRepository.update(userId, {
      isOnline,
    });
  }
  async findInactiveSince(date: Date): Promise<User[]> {
    return this.userRepository.find({
      where: {
        lastLoginAt: LessThanOrEqual(date),
      },
    });
  }

  async lockAccount(email: string, lockedUntil: Date): Promise<void> {
    await this.userRepository.update(
      { email },
      { isLocked: true, accountStatus: 'Locked', lockedUntil },
    );
  }

  async isAccountLocked(email: string): Promise<boolean> {
    const user = await this.userRepository.findOne({ where: { email } });
    return user?.isLocked ?? false;
  }

  async deactivateAccount(email: string) {
    await this.userRepository.update({ email }, { accountStatus: 'Banned' });
  }

  async isAccountDeactivated(email: string): Promise<boolean> {
    const user = await this.userRepository.findOne({ where: { email } });
    return user?.accountStatus === 'Banned';
  }

  // unlock account after lock duration
  async unlockAccount(email: string): Promise<void> {
    await this.userRepository.update(
      { email },
      { isLocked: false, accountStatus: 'Active', lockedUntil: null },
    );
  }

  private async notifyAdminsForApproval(
    approvers: { email: string; name: string }[],
    actionLabel: string,
    entityType: string,
    target: { id: number; name: string; email?: string; status?: string },
    performedBy: User,
    justification: string,
    action: string,
  ) {
    if (!approvers?.length) {
      this.logger.warn(`No approvers found for ${actionLabel} ${entityType}`);
      return;
    }

    for (const a of approvers) {
      if (!a.email) continue;

      const approvalUrl = `${this.baseUrl}/app/${entityType.toLowerCase()}s/${target.id}/approve?action=${action}`;
      const subject = `Approval needed: ${actionLabel} ${entityType} ${target.name}`;

      const context = {
        actionLabel,
        entityType,
        approverName: a.name,
        initiatorName: performedBy.getDisplayName(),
        initiatorRole: performedBy.roles?.[0]?.name ?? 'Admin',
        requestId: `${entityType.toUpperCase()}-${target.id}-${Date.now()}`,
        requestedAt: new Date().toISOString(),
        environment: this.configService.get('NODE_ENV') ?? 'production',
        action,
        target,
        justification,
        approvalUrl,
        year: new Date().getFullYear(),
        orgName: this.configService.get('ORG_NAME') ?? 'Pearl Bank',
      };

      try {
        await this.mailService.sendMail({
          to: a.email,
          subject,
          template: 'approval',
          context,
        });
      } catch (err) {
        this.logger.error(
          `Failed to send approval email to ${a.email}: ${err?.message}`,
          err?.stack,
        );
      }
    }
  }
}

