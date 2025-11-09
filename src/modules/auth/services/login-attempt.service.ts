import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, MoreThan, Between, Auth } from 'typeorm';
import { LoginAttempt } from 'src/modules/users/entities/login-attempt.entity';
import { AuditService } from 'src/modules/audit/audit.service';
import { UserService } from 'src/modules/users/services/users.service';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';
import { TotpService } from './totp.service';
import { LocationService } from './location.service';
import { OtpService } from './otp.service';
import { User } from 'src/modules/users/entities/user.entity';
import { AuthProvider } from 'src/commons/shared/enums/user.enums';

@Injectable()
export class LoginAttemptService {
  private readonly logger = new Logger(LoginAttemptService.name);
  constructor(
    @InjectRepository(LoginAttempt)
    private readonly loginAttemptRepository: Repository<LoginAttempt>,
    private readonly auditService: AuditService,
    private readonly userService: UserService,
    private readonly totpService: TotpService,
    private readonly otpService: OtpService,
    private readonly locationService: LocationService,
  ) {}

  async createAttempt(data: {
    username: string;
    ip: string;
    userAgent: string;
    success: boolean;
    status?: string;
    authProvider: AuthProvider;
    message?: string;
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<LoginAttempt> {
    const attempt = this.loginAttemptRepository.create({
      username: data.username,
      ip: data.ip,
      userAgent: data.userAgent,
      success: data.success,
      status: data.status || (data.success ? 'successful' : 'failed'),
      authProvider: data.authProvider,
      message: data.message,
      userId: data.userId,
      metadata: data.metadata || {},
    });

    return this.loginAttemptRepository.save(attempt);
  }

  async countRecentFailedAttempts(
    username: string,
    withinMinutes: number = 15,
  ): Promise<number> {
    const since = new Date(Date.now() - withinMinutes * 60 * 1000);

    return this.loginAttemptRepository.count({
      where: {
        username: username.toLowerCase(),
        success: false,
        attemptedAt: MoreThan(since),
      },
    });
  }

  async getRecentAttempts(
    username: string,
    limit: number = 10,
  ): Promise<LoginAttempt[]> {
    return this.loginAttemptRepository.find({
      where: { username: username.toLowerCase() },
      order: { attemptedAt: 'DESC' },
      take: limit,
    });
  }

  async getUserAttempts(
    userId: string,
    limit: number = 50,
  ): Promise<LoginAttempt[]> {
    return this.loginAttemptRepository.find({
      where: { userId },
      order: { attemptedAt: 'DESC' },
      take: limit,
    });
  }

  async getAttemptsByDateRange(
    startDate: Date,
    endDate: Date,
    filters?: {
      success?: boolean;
      authProvider?: string;
      username?: string;
    },
  ): Promise<LoginAttempt[]> {
    const query = this.loginAttemptRepository.createQueryBuilder('attempt');

    query.where('attempt.attemptedAt BETWEEN :startDate AND :endDate', {
      startDate,
      endDate,
    });

    if (filters?.success !== undefined) {
      query.andWhere('attempt.success = :success', {
        success: filters.success,
      });
    }

    if (filters?.authProvider) {
      query.andWhere('attempt.authProvider = :authProvider', {
        authProvider: filters.authProvider,
      });
    }

    if (filters?.username) {
      query.andWhere('attempt.email = :email', {
        username: filters.username.toLowerCase(),
      });
    }

    return query.orderBy('attempt.attemptedAt', 'DESC').getMany();
  }

  async getFailedAttemptsStats(withinHours: number = 24): Promise<{
    total: number;
    uniqueEmails: number;
    uniqueIps: number;
    topAttemptedEmails: Array<{ username: string; count: number }>;
  }> {
    const since = new Date(Date.now() - withinHours * 60 * 60 * 1000);

    const attempts = await this.loginAttemptRepository.find({
      where: {
        success: false,
        attemptedAt: MoreThan(since),
      },
    });

    const uniqueEmails = new Set(attempts.map((a) => a.username)).size;
    const uniqueIps = new Set(attempts.map((a) => a.ip)).size;

    // Count attempts by email
    const emailCounts = attempts.reduce(
      (acc, attempt) => {
        acc[attempt.username] = (acc[attempt.username] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    const topAttemptedEmails = Object.entries(emailCounts)
      .map(([username, count]) => ({ username, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      total: attempts.length,
      uniqueEmails,
      uniqueIps,
      topAttemptedEmails,
    };
  }

  async cleanOldAttempts(olderThanDays: number = 90): Promise<number> {
    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000,
    );

    const result = await this.loginAttemptRepository.delete({
      attemptedAt: LessThan(cutoffDate),
    });

    return result.affected || 0;
  }

  async getLastSuccessfulLogin(username: string): Promise<LoginAttempt | null> {
    return this.loginAttemptRepository.findOne({
      where: {
        username: username.toLowerCase(),
        success: true,
      },
      order: { attemptedAt: 'DESC' },
    });
  }

  async hasRecentSuccessfulLogin(
    username: string,
    withinMinutes: number = 5,
  ): Promise<boolean> {
    const since = new Date(Date.now() - withinMinutes * 60 * 1000);

    const count = await this.loginAttemptRepository.count({
      where: {
        username: username.toLowerCase(),
        success: true,
        attemptedAt: MoreThan(since),
      },
    });

    return count > 0;
  }

  async getLoginStatsByProvider(
    startDate: Date,
    endDate: Date,
  ): Promise<Array<{ provider: string; total: number; successful: number }>> {
    const attempts = await this.getAttemptsByDateRange(startDate, endDate);

    const statsByProvider = attempts.reduce(
      (acc, attempt) => {
        if (!acc[attempt.authProvider]) {
          acc[attempt.authProvider] = { total: 0, successful: 0 };
        }
        acc[attempt.authProvider].total++;
        if (attempt.success) {
          acc[attempt.authProvider].successful++;
        }
        return acc;
      },
      {} as Record<string, { total: number; successful: number }>,
    );

    return Object.entries(statsByProvider).map(([provider, stats]) => ({
      provider,
      total: stats.total,
      successful: stats.successful,
    }));
  }

  /**
   * Complete login after OTP/TOTP verification.
   */
  async handleLoginSuccess(user: User, data: {
    username: string;
    userId: string;
    otp?: string;
    totpCode?: string;
    ip?: string;
    status?: string;
    userAgent?: string;
    authProvider: AuthProvider;
    message?: string;
  }): Promise<User> {
    try{
    const { userId, otp, totpCode, ip,message, userAgent, authProvider } = data;

    // Verify OTP
    if (user.otpEnabled && otp) {
      const isOtpValid = await this.otpService.verifyOtp(userId, otp);
      if (!isOtpValid) throw new UnauthorizedException('Invalid OTP code');
    }

    // Verify TOTP
    if (user.totpEnabled && totpCode) {
      const isTotpValid = await this.totpService.verifyTotp(userId, totpCode);
      if (!isTotpValid)
        throw new UnauthorizedException('Invalid authenticator code');
    }

    // Log successful login
    const attempt = await this.createAttempt({
      username: data.username,
      ip: ip || 'unknown',
      userAgent: userAgent || 'unknown',
      success: true,
      status: data.status,
      authProvider,
      message: message || 'Login successful',
      userId: user.id,
    });

    this.auditService.logAuthenticationEvent({
      attemptId: attempt.id,
      username: user.email,
      action: AuditActionEnum.LOGIN_SUCCESS,
      success: true,
      reason: message,
      ipAddress: ip || 'unknown',
    });

    this.userService.updateLastLogin(user.id, ip || 'unknown');

    // Track and notify unusual locations
    if (ip) {
      this.locationService.checkAndNotifyUnusualLocation(user, ip, new Date());
    }

    return user;
  } catch(error){
    this.logger.error(`Error in handleLoginSuccess: ${error.message}`);
    throw error;
  }
  }

  /**
   * Handle and log failed login attempts with account lock logic.
   */
  async handleLoginFailure(data: {
    username: string;
    ip: string;
    userAgent: string;
    message: string;
    authProvider?: AuthProvider;
  }): Promise<void> {
    const { username, ip, userAgent, message, authProvider } = data;
    const attempt = await this.createAttempt({
      username,
      ip,
      userAgent,
      success: false,
      authProvider,
      message,
    });

    const failedAttempts = await this.countRecentFailedAttempts(username, 15);

    if (failedAttempts >= 3) {
      const user = await this.userService.findAuthUser(username);
      if (user) {
        await this.userService.lockUser(
          user.id,
          30,
          'Too many failed login attempts',
        );

        await this.auditService.logAuthenticationEvent({
          attemptId: attempt.id,
          username,
          action: AuditActionEnum.ACCOUNT_LOCKED,
          success: false,
          reason: `Account locked after ${failedAttempts} failed attempts`,
          ipAddress: ip,
        });

        this.logger.warn(
          `Account ${username} locked after ${failedAttempts} failed attempts`,
        );
      }
    }

    await this.auditService.logAuthenticationEvent({
      attemptId: attempt.id,
      username,
      action: AuditActionEnum.LOGIN_FAILED,
      success: false,
      reason: message,
      ipAddress: ip,
    });
  }
}
