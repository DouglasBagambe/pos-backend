import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Not, IsNull, LessThan } from "typeorm";
import * as bcrypt from "bcryptjs";
import * as crypto from "crypto";
import { CreateUserDto } from "./dto/user.dto";
import { User } from "./entities/user.entity";
import {
  AuthProvider,
  OtpMethod,
  UserStatus,
} from "src/commons/shared/enums/users.enum";

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async findAll(filters?: {
    status?: UserStatus;
    authProvider?: string;
    page?: number;
    limit?: number;
  }): Promise<{ users: User[]; total: number }> {
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    const skip = (page - 1) * limit;

    const query = this.userRepository.createQueryBuilder("user");

    if (filters?.status) {
      query.andWhere("user.status = :status", { status: filters.status });
    }

    if (filters?.authProvider) {
      query.andWhere("user.authProvider = :authProvider", {
        authProvider: filters.authProvider,
      });
    }

    query.skip(skip).take(limit).orderBy("user.createdAt", "DESC");

    const [users, total] = await query.getManyAndCount();

    return { users, total };
  }

  async findById(id: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ["tenantMemberships", "tenantMemberships.tenant"],
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return user;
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
    return this.userRepository.findOne({
      where: [
        { email: identifier.toLowerCase() },
        { username: identifier.toLowerCase() },
      ],
      select: [
        "id",
        "firstname",
        "lastname",
        "email",
        "username",
        "password",
        "authProvider",
        "externalId",
        "status",
        "isLocked",
        "lockedUntil",
        "failedLoginAttempts",
        "lastFailedLogin",
        "mfaEnabled",
        "mfaSecret",
        "mfaVerified",
      ],
    });
  }

  async createUser(data: CreateUserDto): Promise<User> {
    const email = data.email.toLowerCase();

    // Check if user already exists
    const existingUser = await this.findByEmail(email);
    if (existingUser) {
      throw new ConflictException("User with this email already exists");
    }

    if (data.username) {
      const existingUsername = await this.findByUsername(data.username);
      if (existingUsername) {
        throw new ConflictException("Username already taken");
      }
    }

    // Determine auth provider if not specified
    let authProvider = data.authProvider;
    if (!authProvider) {
      authProvider = email.endsWith("@mtn.com")
        ? AuthProvider.MTN_AD
        : AuthProvider.LOCAL;
    }

    // Auto-generate username for MTN users

    const user = this.userRepository.create({
      email,
      firstname: data.firstname,
      lastname: data.lastname,
      username: data.username,
      phoneNumber: data.phoneNumber,
      authProvider,
      status: UserStatus.PENDING, // Requires approval
    });

    return this.userRepository.save(user);
  }

  async approveUser(userId: string, approvedBy: string): Promise<User> {
    const user = await this.findById(userId);

    if (user.status !== UserStatus.PENDING) {
      throw new BadRequestException("User is not pending approval");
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

    if (user.isMtnUser()) {
      throw new BadRequestException(
        "MTN users must use Active Directory authentication",
      );
    }

    if (user.authProvider !== AuthProvider.LOCAL) {
      throw new BadRequestException("Only local auth users can set passwords");
    }

    // Verify token if provided
    if (token && user.passwordResetToken) {
      const isValid = crypto.timingSafeEqual(
        Buffer.from(token, "hex"),
        user.passwordResetToken,
      );

      if (
        !isValid ||
        !user.passwordResetExpires ||
        user.passwordResetExpires < new Date()
      ) {
        throw new BadRequestException(
          "Invalid or expired password reset token",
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

    const token = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(token).digest();

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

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
      failedLoginAttempts: () => "failed_login_attempts + 1",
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
      .where("isLocked = :locked", { locked: true })
      .andWhere("lockedUntil IS NOT NULL")
      .andWhere("lockedUntil < :now", { now: new Date() })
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
