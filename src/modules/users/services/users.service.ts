import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull, LessThan } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { CreateUserDto } from '../dto/user.dto';
import { User } from '../entities/user.entity';
import {
  AuthProvider,
  OtpMethod,
  UserStatus,
} from 'src/commons/shared/enums/user.enums';
import { NumberFormatter } from 'src/commons/utils/formatNumber';
import { RedisCacheService } from 'src/redis/redis-cache.service';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);
  private readonly numberFormatter = new NumberFormatter();

  // Cache TTL configurations
  private readonly USER_CACHE_TTL = 3600; // 1 hour
  private readonly AUTH_CACHE_TTL = 1800; // 30 minutes (more sensitive)

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private redisCacheService: RedisCacheService,
  ) {}

  /**
   * Generate cache keys for a user
   */
  private getUserCacheKeys(user: User): string[] {
    const keys: string[] = [`user:id:${user.id}`];

    if (user.email) keys.push(`user:email:${user.email.toLowerCase()}`);
    if (user.username)
      keys.push(`user:username:${user.username.toLowerCase()}`);
    if (user.phoneNumber) keys.push(`user:phone:${user.phoneNumber}`);

    return keys;
  }

  /**
   * Cache user with multiple keys
   */
  async cacheUser(
    user: User,
    ttl: number = this.USER_CACHE_TTL,
  ): Promise<void> {
    const keys = this.getUserCacheKeys(user);
    await Promise.all(
      keys.map((key) => this.redisCacheService.cacheUser(key, user, ttl)),
    );
  }

  /**
   * Invalidate all cache keys for a user
   */
  private async invalidateUserCache(user: User): Promise<void> {
    const keys = this.getUserCacheKeys(user);
    await Promise.all(
      keys.map((key) => this.redisCacheService.invalidateUser(key)),
    );
  }

  /**
   * Create or return existing user
   */
  async createOrFind(userData: CreateUserDto): Promise<User> {
    let user = await this.findByContactInfo(
      userData.email,
      userData.phoneNumber,
    );

    if (user) {
      return user;
    }

    if (userData.password) {
      userData.password = await bcrypt.hash(userData.password, 12);
    }

    user = this.userRepository.create({
      email: userData.email.toLowerCase(),
      firstname: userData.firstname,
      lastname: userData.lastname,
      username: userData.username?.toLowerCase(),
      phoneNumber: this.numberFormatter.sanitizePhoneNumber(
        userData.phoneNumber,
      ),
      roles: userData.roles || [],
      authProvider: userData.authProvider,
      status: UserStatus.ACTIVE,
      createdBy: userData.createdBy,
    });

    const savedUser = await this.userRepository.save(user);
    await this.cacheUser(savedUser);

    return savedUser;
  }

  /**
   * Create a new user (throws error if exists)
   */
  async create(userData: CreateUserDto): Promise<User> {
    const existingUser = await this.findByEmail(userData.email.toLowerCase());
    if (existingUser) {
      throw new ConflictException(
        `User with email '${userData.email}' already exists`,
      );
    }

    if (userData.password) {
      userData.password = await bcrypt.hash(userData.password, 12);
    }

    const user = this.userRepository.create({
      ...userData,
      authProvider: userData.authProvider,
      status: UserStatus.ACTIVE,
    });

    const savedUser = await this.userRepository.save(user);
    await this.cacheUser(savedUser);

    return savedUser;
  }

  /**
   * Find all users with optional filters
   */
  async findAll(
    filters?: {
      status?: UserStatus;
      authProvider?: string;
      page?: number;
      limit?: number;
      search?: string;
      tenantId?: string;
    },
    requestingUserId?: string,
    isSuperAdmin?: boolean,
  ): Promise<{ users: User[]; total: number; page: number; limit: number }> {
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    const skip = (page - 1) * limit;

    const query = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'roles')
      .leftJoinAndSelect('user.memberships', 'memberships')
      .leftJoinAndSelect('memberships.tenant', 'tenant');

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

  /**
   * Find by contact info (email or phone)
   */
  async findByContactInfo(
    email?: string,
    phoneNumber?: string,
  ): Promise<User | null> {
    // Try cache first
    if (email) {
      const cacheKey = `user:email:${email.toLowerCase()}`;
      const cached = await this.redisCacheService.getCachedUser(cacheKey);
      if (cached) return cached;
    }

    if (phoneNumber) {
      const sanitizedPhone =
        this.numberFormatter.sanitizePhoneNumber(phoneNumber);
      const cacheKey = `user:phone:${sanitizedPhone}`;
      const cached = await this.redisCacheService.getCachedUser(cacheKey);
      if (cached) return cached;
    }

    // Build query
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

    const user = await this.userRepository.findOne({ where });

    if (user) {
      await this.cacheUser(user);
    }

    return user;
  }

  /**
   * Find user by ID with relations
   */
  async findById(id: string): Promise<User> {
    const cacheKey = `user:id:${id}`;
    const cached = await this.redisCacheService.getCachedUser(cacheKey);

    if (cached) {
      return cached;
    }

    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['memberships', 'memberships.tenant'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.cacheUser(user);
    return user;
  }

  /**
   * Find user with their tenants and roles
   */
  async findUserWithTenants(userId: string): Promise<User> {
    return this.findById(userId); // Already includes relations
  }

  /**
   * Find by email
   */
  async findByEmail(email: string): Promise<User | null> {
    const cacheKey = `user:email:${email.toLowerCase()}`;
    const cached = await this.redisCacheService.getCachedUser(cacheKey);

    if (cached) {
      return cached;
    }

    const user = await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
      relations: ['memberships', 'memberships.tenant'],
    });

    if (user) {
      await this.cacheUser(user);
    }

    return user;
  }

  /**
   * Find by username
   */
  async findByUsername(username: string): Promise<User | null> {
    const cacheKey = `user:username:${username.toLowerCase()}`;
    const cached = await this.redisCacheService.getCachedUser(cacheKey);

    if (cached) {
      return cached;
    }

    const user = await this.userRepository.findOne({
      where: { username: username.toLowerCase() },
      relations: ['memberships', 'memberships.tenant'],
    });

    if (user) {
      await this.cacheUser(user);
    }

    return user;
  }

  /**
   * Find by phone number
   */
  async findByPhoneNumber(phoneNumber: string): Promise<User | null> {
    const cacheKey = `user:phone:${phoneNumber}`;
    const cached = await this.redisCacheService.getCachedUser(cacheKey);

    if (cached) {
      return cached;
    }

    const user = await this.userRepository.findOne({
      where: { phoneNumber },
      relations: ['memberships', 'memberships.tenant'],
    });

    if (user) {
      await this.cacheUser(user);
    }

    return user;
  }

  /**
   * Find auth user (for login) - OPTIMIZED with cache
   */
  async findAuthUser(identifier: string): Promise<User | null> {
    const normalized = identifier.trim().toLowerCase();
    const authCacheKey = `auth:${normalized}`;

    // Try auth cache first (maps identifier to user ID)
    const cachedUserId =
      await this.redisCacheService.getCachedUser(authCacheKey);

    if (cachedUserId && typeof cachedUserId === 'string') {
      // Got user ID from cache, now get full user
      const userCacheKey = `user:id:${cachedUserId}`;
      const cachedUser =
        await this.redisCacheService.getCachedUser(userCacheKey);

      if (cachedUser) {
        return cachedUser;
      }

      // User cache expired but we have ID, fetch and cache
      try {
        return await this.findById(cachedUserId);
      } catch {
        // User might be deleted, invalidate auth cache
        console.log(`Invalidating stale auth cache for ${authCacheKey}`);
        await this.redisCacheService.invalidateUser(authCacheKey);
      }
    }

    // Determine identifier type
    const isPhoneNumber = /^(\+?\d{7,15}|0\d{9})$/.test(normalized);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);

    const where: Record<string, string> = {};

    if (isPhoneNumber) {
      const phoneNumber = normalized.startsWith('+')
        ? normalized
        : normalized.replace(/^0/, '+256');
      where.phoneNumber = phoneNumber;
    } else if (isEmail) {
      where.email = normalized;
    } else {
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
        // TOTP / OTP flags needed during login for 2FA decisions
        'totpEnabled',
        'totpVerified',
        'otpEnabled',
        'otpMethod',
      ],
    });

    if (user) {
      // Cache the full user
      await this.cacheUser(user, this.AUTH_CACHE_TTL);

      // Cache the identifier -> user ID mapping
      await this.redisCacheService.cacheUser(
        authCacheKey,
        user.id,
        this.AUTH_CACHE_TTL,
      );
    }

    return user;
  }

  /**
   * Update user - with proper cache invalidation
   */
  async updateUser(
    userId: string,
    data: Partial<User>,
    updatedBy?: string,
  ): Promise<User> {
    const user = await this.findById(userId);

    // Store old values for cache invalidation
    const oldEmail = user.email;
    const oldUsername = user.username;
    const oldPhone = user.phoneNumber;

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
    this.logger.log(`Deleting cache for user ${userId}  before update`);
    // Invalidate old cache keys
    this.invalidateUserCache(user);

    // If contact info changed, invalidate old keys
    if (oldEmail !== user.email) {
      await this.redisCacheService.invalidateUser(`user:email:${oldEmail}`);
    }
    if (oldUsername !== user.username) {
      await this.redisCacheService.invalidateUser(
        `user:username:${oldUsername}`,
      );
    }
    if (oldPhone !== user.phoneNumber) {
      await this.redisCacheService.invalidateUser(`user:phone:${oldPhone}`);
    }

    const updatedUser = await this.userRepository.save(user);

    // Cache with new keys
    await this.cacheUser(updatedUser);

    return updatedUser;
  }

  /**
   * Update last login - lightweight, no full cache refresh
   */
  async updateLastLogin(userId: string, ip: string): Promise<void> {
    await this.userRepository.update(userId, {
      lastLoginAt: new Date(),
      lastLoginIp: ip,
      failedLoginAttempts: 0,
    });
  }

  /**
   * Save updated user
   */
  async saveUpdatedUser(user: User): Promise<User> {
    // Invalidate old cache

    const updatedUser = await this.userRepository.save(user);

    // Cache updated user
    await this.cacheUser(updatedUser);

    return updatedUser;
  }

  /**
   * Delete user
   */
  async deleteUser(userId: string): Promise<void> {
    const user = await this.findById(userId);

    // Invalidate all cache keys
    await this.invalidateUserCache(user);

    await this.userRepository.softDelete(user.id);
  }

  /**
   * Enable OTP
   */
  async enableOtp(userId: string, method: OtpMethod): Promise<void> {
    const user = await this.findById(userId);
    user.mfaEnabled = true;
    user.otpMethod = method;

    await this.saveUpdatedUser(user);
  }

  /**
   * Disable OTP
   */
  async disableOtp(userId: string): Promise<void> {
    const user = await this.findById(userId);
    user.mfaEnabled = false;
    user.otpMethod = null;

    await this.saveUpdatedUser(user);
  }

  // ... Keep other methods (approveUser, setPassword, etc.) but apply same pattern

  async approveUser(userId: string, approvedBy: string): Promise<User> {
    const user = await this.findById(userId);

    if (user.status !== UserStatus.PENDING) {
      throw new BadRequestException('User is not pending approval');
    }

    user.status = UserStatus.APPROVED;
    user.approvedBy = approvedBy;
    user.approvedAt = new Date();

    return this.saveUpdatedUser(user);
  }

  async suspendUser(userId: string, suspendedBy: string): Promise<User> {
    const user = await this.findById(userId);
    user.status = UserStatus.SUSPENDED;
    user.metadata = {
      ...user.metadata,
      suspendedBy,
      suspendedAt: new Date().toISOString(),
    };
    return this.saveUpdatedUser(user);
  }

  async activateUser(userId: string, activatedBy: string): Promise<User> {
    const user = await this.findById(userId);
    user.status = UserStatus.ACTIVE;
    user.isLocked = false;
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
    user.approvedBy = activatedBy;
    user.approvedAt = new Date();
    return this.saveUpdatedUser(user);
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
    return this.saveUpdatedUser(user);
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
    return this.saveUpdatedUser(user);
  }

  async incrementFailedAttempts(userId: string): Promise<void> {
    await this.userRepository.update(userId, {
      failedLoginAttempts: () => 'failed_login_attempts + 1',
      lastFailedLogin: new Date(),
    });
    this.logger.log(
      `Deleting cache for user ${userId}  after incrementing failed attempts`,
    );
    // Invalidate cache
    await this.redisCacheService.invalidateUser(`user:id:${userId}`);
  }

  async resetFailedAttempts(userId: string): Promise<void> {
    await this.userRepository.update(userId, {
      failedLoginAttempts: 0,
      lastFailedLogin: null,
    });
    this.logger.log(
      `Deleting cache for user ${userId}  after resetting failed attempts`,
    );
    // Invalidate cache
    await this.redisCacheService.invalidateUser(`user:id:${userId}`);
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

  async updateOnlineStatus(userId: string, online: boolean): Promise<void> {
    await this.userRepository.update(userId, { isOnline: online });
    // Don't cache this - it changes too frequently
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

  async updateLastLoginLocation(
    userId: string,
    location: {
      country: string;
      city: string;
      latitude: number;
      longitude: number;
    },
  ): Promise<void> {
    await this.userRepository.update(userId, {
      lastLoginLocation: {
        country: location.country,
        city: location.city,
        latitude: location.latitude,
        longitude: location.longitude,
      },
    });
  }

  async updateKnownLocation(
    userId: string,
    locations: any[],
  ): Promise<void> {
   const user=  await this.findById(userId);
   user.knownLocations=locations;
   this.userRepository.save(user);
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

  async setPassword(
    userId: string,
    password: string,
    token?: string,
  ): Promise<User> {
    const user = await this.findById(userId);

    if (user.authProvider !== AuthProvider.LOCAL) {
      throw new BadRequestException('Only local auth users can set passwords');
    }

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

    if (user.status === UserStatus.APPROVED) {
      user.status = UserStatus.ACTIVE;
    }

    return this.saveUpdatedUser(user);
  }

  async generatePasswordResetToken(userId: string): Promise<string> {
    const user = await this.findById(userId);

    const token = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(token).digest();

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.saveUpdatedUser(user);

    return token;
  }
}
