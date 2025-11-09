import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull, LessThan, In } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { CreateUserDto } from '../dto/user.dto';
import { User } from '../entities/user.entity';
import {
  AuthProvider,
  OtpMethod,
  UserStatus,
} from 'src/commons/shared/enums/user.enums';
import { Membership } from 'src/modules/tenants/entities/membership.entity';
import { NumberFormatter } from 'src/commons/utils/formatNumber';

@Injectable()
export class UserService {
  private readonly numberFormatter = new NumberFormatter();
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Create or return existing user
   * If user exists with the email or phoneNumber, return them
   * Otherwise create a new user
   */
  async createOrFind(userData: CreateUserDto): Promise<User> {
    // Try to find existing user by email
    let user = await this.findByContactInfo(
      userData.email,
      userData.phoneNumber,
    );

    if (user) {
      // User exists, return them
      return user;
    }

    // User doesn't exist, create new one
    user = this.userRepository.create({
      email: userData.email.toLowerCase(),
      firstname: userData.firstname,
      lastname: userData.lastname,
      username: userData.username.toLowerCase(),
      phoneNumber: this.numberFormatter.sanitizePhoneNumber(
        userData.phoneNumber,
      ),
      roles: userData.roles || [],
      authProvider: userData.authProvider,
      status: UserStatus.ACTIVE,
      createdBy: userData.createdBy,
    });

    return await this.userRepository.save(user);
  }

  /**
   * Create a new user (throws error if exists)
   */
  async create(userData: CreateUserDto): Promise<User> {
    // Check if user already exists
    const existingUser = await this.findByEmail(userData.email.toLowerCase());
    if (existingUser) {
      throw new ConflictException(
        `User with email '${userData.email}' already exists`,
      );
    }
    
    // hash password if provided
    if (userData.password) {
      const hashedPassword = await bcrypt.hash(userData.password, 12);
      userData.password = hashedPassword;
    }

    const user = this.userRepository.create({
      ...userData,
      authProvider: userData.authProvider,
      status: UserStatus.ACTIVE,
    });

    return await this.userRepository.save(user);
  }

  /**
   * Find all users with optional filters
   * For Super Admin: sees all users
   * For Tenant Admin: sees only tenant members
   */
  async findAll(
    filters?: {
      status?: UserStatus;
      authProvider?: string;
      page?: number;
      limit?: number;
      search?: string;
      tenantId?: string; // Filter by tenant
    },
    requestingUserId?: string,
    isSuperAdmin?: boolean,
  ): Promise<{ users: User[]; total: number; page: number; limit: number }> {
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    const skip = (page - 1) * limit;

    const query = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .leftJoinAndSelect('user.memberships', 'memberships')
      .leftJoinAndSelect('memberships.tenant', 'tenant');

    // If not super admin, filter by tenants the user manages
    if (!isSuperAdmin && requestingUserId && filters?.tenantId) {
      query.innerJoin(
        'user.memberships',
        'filterMembership',
        'filterMembership.tenantId = :tenantId',
        { tenantId: filters.tenantId },
      );
    }

    if (filters?.status) {
      query.andWhere('user.status = :status', { status: filters.status });
    }

    if (filters?.authProvider) {
      query.andWhere('user.authProvider = :authProvider', {
        authProvider: filters.authProvider,
      });
    }

    if (filters?.search) {
      query.andWhere(
        '(user.firstname ILIKE :search OR user.lastname ILIKE :search OR user.email ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    query.skip(skip).take(limit).orderBy('user.createdAt', 'DESC');

    const [users, total] = await query.getManyAndCount();

    return { users, total, page, limit };
  }

  // provide phoneNumber and email to find user if any match
  async findByContactInfo(
    email?: string,
    phoneNumber?: string,
  ): Promise<User | null> {
    const where: any[] = [];

    if (email) {
      where.push({ email: email.toLowerCase() });
    }

    if (phoneNumber) {
      const sanitizedPhone =
        this.numberFormatter.sanitizePhoneNumber(phoneNumber);
      where.push({ phoneNumber: sanitizedPhone });
    }

    if (where.length === 0) {
      return null;
    }

    return this.userRepository.findOne({
      where,
    });
  }

  /**
   * Find user by ID with tenant memberships
   */
  async findById(id: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['memberships', 'memberships.tenant'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  /**
   * Find user with their tenants and roles in each
   */
  async findUserWithTenants(userId: string): Promise<any> {
    const memberships = await this.userRepository.find({
      where: { id: userId },
      relations: ['memberships'],
    });

    return memberships;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email: email.toLowerCase() },
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { username: username.toLowerCase() },
    });
  }

  async findByPhoneNumber(phoneNumber: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { phoneNumber },
    });
  }

  async findAuthUser(identifier: string): Promise<User | null> {
    const normalized = identifier.trim().toLowerCase();

    // Check if identifier looks like a phone number
    const isPhoneNumber = /^(\+?\d{7,15}|0\d{9})$/.test(normalized);

    // Check if identifier looks like an email
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);

    // Build where conditions
    const where: Record<string, string> = {};

    if (isPhoneNumber) {
      // Normalize to E.164 if needed (e.g., replace 07 with +2567)
      const phoneNumber = normalized.startsWith('+')
        ? normalized
        : normalized.replace(/^0/, '+256');

      where.phoneNumber = phoneNumber;
    } else if (isEmail) {
      const email = normalized;
      where.email = email;
    } else {
      // Otherwise treat as username
      where.username = normalized;
    }

    const user = await this.userRepository.findOne({
      where,
      select: [
        'id',
        'firstname',
        'lastname',
        'email',
        'username',
        'phoneNumber',
        'password',
        'authProvider',
        'externalId',
        'status',
        'isLocked',
        'lockedUntil',
        'failedLoginAttempts',
        'lastFailedLogin',
        'mfaEnabled',
        'mfaSecret',
        'mfaVerified',
      ],
    });
    return user;
  }

  async approveUser(userId: string, approvedBy: string): Promise<User> {
    const user = await this.findById(userId);

    if (user.status !== UserStatus.PENDING) {
      throw new BadRequestException('User is not pending approval');
    }

    user.status = UserStatus.APPROVED;
    user.approvedBy = approvedBy;
    user.approvedAt = new Date();

    return this.userRepository.save(user);
  }

  async setPassword(
    userId: string,
    password: string,
    token?: string,
  ): Promise<User> {
    const user = await this.findById(userId);



    if (user.authProvider !== AuthProvider.LOCAL) {
      throw new BadRequestException('Only local auth users can set passwords');
    }

    // Verify token if provided
    if (token && user.passwordResetToken) {
      const isValid = crypto.timingSafeEqual(
        Buffer.from(token, 'hex'),
        user.passwordResetToken,
      );

      if (
        !isValid ||
        !user.passwordResetExpires ||
        user.passwordResetExpires < new Date()
      ) {
        throw new BadRequestException(
          'Invalid or expired password reset token',
        );
      }
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    user.password = hashedPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;

    // Activate user if approved
    if (user.status === UserStatus.APPROVED) {
      user.status = UserStatus.ACTIVE;
    }

    return this.userRepository.save(user);
  }

  async generatePasswordResetToken(userId: string): Promise<string> {
    const user = await this.findById(userId);

    const token = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(token).digest();

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.userRepository.save(user);

    return token;
  }

  async updateUser(
    userId: string,
    data: Partial<User>,
    updatedBy?: string,
  ): Promise<User> {
    const user = await this.findById(userId);

    // Don't allow updating certain fields
    delete data.id;
    delete data.email;
    delete data.password;
    delete data.createdAt;
    delete data.passwordResetToken;

    Object.assign(user, data);

    if (updatedBy) {
      user.metadata = {
        ...user.metadata,
        lastEditedBy: updatedBy,
        lastEditedAt: new Date().toISOString(),
      };
    }

    return this.userRepository.save(user);
  }

  async suspendUser(userId: string, suspendedBy: string): Promise<User> {
    const user = await this.findById(userId);
    user.status = UserStatus.SUSPENDED;
    user.metadata = {
      ...user.metadata,
      suspendedBy,
      suspendedAt: new Date().toISOString(),
    };
    return this.userRepository.save(user);
  }

  async activateUser(userId: string, activatedBy: string): Promise<User> {
    const user = await this.findById(userId);
    user.status = UserStatus.ACTIVE;
    user.isLocked = false;
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
    user.approvedBy = activatedBy;
    user.approvedAt = new Date();
    return this.userRepository.save(user);
  }

  async lockUser(
    userId: string,
    durationMinutes: number = 30,
    reason?: string,
  ): Promise<User> {
    const user = await this.findById(userId);
    user.isLocked = true;
    user.lockedUntil = new Date(Date.now() + durationMinutes * 60 * 1000);
    user.status = UserStatus.LOCKED;
    user.metadata = {
      ...user.metadata,
      lockReason: reason,
      lockedAt: new Date().toISOString(),
    };
    return this.userRepository.save(user);
  }

  async unlockUser(userId: string): Promise<User> {
    const user = await this.findById(userId);
    user.isLocked = false;
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
    user.status = UserStatus.ACTIVE;
    user.metadata = {
      ...user.metadata,
      unlockedAt: new Date().toISOString(),
    };
    return this.userRepository.save(user);
  }

  async incrementFailedAttempts(userId: string): Promise<void> {
    await this.userRepository.update(userId, {
      failedLoginAttempts: () => 'failed_login_attempts + 1',
      lastFailedLogin: new Date(),
    });
  }

  async resetFailedAttempts(userId: string): Promise<void> {
    await this.userRepository.update(userId, {
      failedLoginAttempts: 0,
      lastFailedLogin: null,
    });
  }

  async checkAndUnlockExpiredLocks(): Promise<void> {
    await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({
        isLocked: false,
        status: UserStatus.ACTIVE,
        lockedUntil: null,
      })
      .where('isLocked = :locked', { locked: true })
      .andWhere('lockedUntil IS NOT NULL')
      .andWhere('lockedUntil < :now', { now: new Date() })
      .execute();
  }

  async updateLastLogin(userId: string, ip: string): Promise<void> {
    await this.userRepository.update(userId, {
      lastLoginAt: new Date(),
      lastLoginIp: ip,
      failedLoginAttempts: 0,
    });
  }

  async saveUpdatedUser(user: User): Promise<User> {
    return this.userRepository.save(user);
  }

  async deleteUser(userId: string): Promise<void> {
    const user = await this.findById(userId);
    await this.userRepository.softDelete(user.id);
  }

  async updateOnlineStatus(userId: string, online: boolean): Promise<void> {
    await this.userRepository.update(userId, { isOnline: online });
  }

  async getInactiveUsers(daysInactive: number): Promise<User[]> {
    const cutoffDate = new Date(
      Date.now() - daysInactive * 24 * 60 * 60 * 1000,
    );
    return this.userRepository.find({
      where: {
        lastLoginAt: LessThan(cutoffDate),
        status: UserStatus.ACTIVE,
      },
    });
  }

  async getLockedUsers(): Promise<User[]> {
    return this.userRepository.find({
      where: {
        isLocked: true,
        lockedUntil: Not(IsNull()),
      },
    });
  }

  async getPendingUsers(): Promise<User[]> {
    return this.userRepository.find({
      where: { status: UserStatus.PENDING },
    });
  }

  async enableOtp(userId: string, method: OtpMethod): Promise<void> {
    const user = await this.findById(userId);
    user.mfaEnabled = true;
    user.otpMethod = method;
    await this.userRepository.save(user);
  }

  async disableOtp(userId: string): Promise<void> {
    const user = await this.findById(userId);
    user.mfaEnabled = false;
    user.otpMethod = null;
    await this.userRepository.save(user);
  }
}
