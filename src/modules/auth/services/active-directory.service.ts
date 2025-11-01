import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { Cache, CACHE_MANAGER } from '@nestjs/cache-manager';
import { OtpService } from './otp.service';
import { TotpService } from './totp.service';
import { LocationService } from './location.service';
import { User } from 'src/modules/users/entities/user.entity';
import { LoginAttemptService } from './login-attempt.service';
import { AuditService } from '../../audit/audit.service';
import { OtpMethod, UserStatus } from 'src/commons/shared/enums/user.enums';
import { UserService } from '../../users/services/users.service';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';

@Injectable()
export class LocalActiveDirectoryService {
  private readonly logger = new Logger(LocalActiveDirectoryService.name);
  private readonly ACTIVE_DIRECTORY_URL: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly userService: UserService,
    private readonly loginAttemptService: LoginAttemptService,
    private readonly auditService: AuditService,
    private readonly otpService: OtpService,
    private readonly totpService: TotpService,
    private readonly locationService: LocationService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {
    this.ACTIVE_DIRECTORY_URL = this.configService.get<string>(
      'ACTIVE_DIRECTORY_URL',
    );
  }

  /**
   * Authenticate user against MTN AD and initiate login flow.
   */
  async initiateLogin(
    username: string,
    password: string,
    ip: string,
    userAgent: string,
  ): Promise<{ requiresOtp: boolean; requiresTotp: boolean; userId?: string }> {
    const cacheResultKey = `mtnad:result:${username}`;

    // Try cached AD result first (no password stored in result)
    const cachedResult = await this.cacheManager.get<string>(cacheResultKey);
    if (cachedResult) {
      // cachedResult was stored as JSON string
      try {
        const parsed = JSON.parse(cachedResult);
        this.logger.debug(`Cache hit for MTN AD result: ${username}`);
        return parsed as {
          requiresOtp: boolean;
          requiresTotp: boolean;
          userId?: string;
        };
      } catch (err) {
        // malformed cache entry: remove and continue
        await this.cacheManager.del(cacheResultKey);
        this.logger.warn(`Invalid cached AD result for ${username}, cleared.`);
      }
    }

    // Find local user
    const user = await this.userService.findAuthUser(username);
    if (!user) {
      await this.handleLoginFailure(username, ip, userAgent, 'User not found');
      throw new UnauthorizedException('User not found');
    }

    if (!user.isMtnUser()) {
      await this.handleLoginFailure(
        username,
        ip,
        userAgent,
        'Not an MTN internal user',
      );
      throw new BadRequestException(
        'This account must use password authentication',
      );
    }

    if (!user.canLogin()) {
      await this.handleLoginFailure(
        username,
        ip,
        userAgent,
        `Account status: ${user.status}`,
      );
      if (user.isLocked && user.lockedUntil) {
        const minutesLeft = Math.ceil(
          (user.lockedUntil.getTime() - Date.now()) / 60000,
        );
        throw new UnauthorizedException(
          `Account is locked. Try again in ${minutesLeft} minutes.`,
        );
      }
      throw new UnauthorizedException(
        `Account is ${user.status.toLowerCase()}. Contact administrator.`,
      );
    }

    // Authenticate with MTN AD
    try {
      const response = await firstValueFrom(
        this.httpService.post(this.ACTIVE_DIRECTORY_URL, {
          username,
          password,
        }),
      );

      if (!response?.data) {
        throw new Error('AD service unavailable');
      }

      const {
        userName,
        displayName,
        phoneNumber,
        emailAddress,
        authenticated,
        authSystemError,
        authUserError,
      } = response.data;

      if (authSystemError || authUserError) {
        this.logger.error(
          `AD Error for ${username}: ${authSystemError || authUserError}`,
        );
        throw new UnauthorizedException('Authentication failed');
      }

      if (!authenticated) {
        await this.handleLoginFailure(
          username,
          ip,
          userAgent,
          'Invalid credentials',
        );
        throw new UnauthorizedException('Invalid username or password');
      }

      // Sync user fields
      const [firstname, ...lastnameParts] = displayName?.split(' ') || [];
      const lastname = lastnameParts.join(' ') || '';

      user.firstname = firstname || user.firstname;
      user.lastname = lastname || user.lastname;
      user.phoneNumber = phoneNumber || user.phoneNumber;
      user.email = emailAddress?.toLowerCase() || user.email;
      user.username = userName?.toLowerCase() || user.username;

      if (user.status === UserStatus.APPROVED) {
        user.status = UserStatus.ACTIVE;
      }

      await this.userService.saveUpdatedUser(user);

      const requiresOtp = user.otpEnabled;
      const requiresTotp = user.totpEnabled;

      if (requiresOtp) {
        const method =
          user.otpMethod === OtpMethod.SMS || user.otpMethod === OtpMethod.EMAIL
            ? user.otpMethod
            : OtpMethod.EMAIL;
        await this.otpService.generateAndSendOtp(user.id, method as OtpMethod);
      }

      const result = {
        requiresOtp,
        requiresTotp,
        userId: user.id,
      };

      // Store only the result in cache (no password), short TTL
      await this.cacheManager.set(cacheResultKey, JSON.stringify(result), 60);

      return result;
    } catch (error) {
      this.logger.error(
        `MTN AD authentication error: ${error?.message ?? error}`,
      );
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      await this.handleLoginFailure(
        username,
        ip,
        userAgent,
        'Authentication service error',
      );
      throw new UnauthorizedException('Authentication failed');
    }
  }

  /**
   * Complete login after OTP/TOTP verification.
   */
  async completeLogin(
    userId: string,
    otp?: string,
    totpCode?: string,
    ip?: string,
    userAgent?: string,
  ): Promise<User> {
    const user = await this.userService.findById(userId);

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
    await this.loginAttemptService.createAttempt({
      email: user.email,
      ip: ip || 'unknown',
      userAgent: userAgent || 'unknown',
      success: true,
      authProvider: 'mtn-ad',
      message: 'MTN AD authentication successful',
      userId: user.id,
    });

    await this.auditService.logAuthenticationEvent({
      username: user.email,
      action: AuditActionEnum.LOGIN_SUCCESS,
      success: true,
      reason: 'Successful MTN AD login',
      ipAddress: ip || 'unknown',
    });

    await this.userService.updateLastLogin(user.id, ip || 'unknown');

    // Track and notify unusual locations
    if (ip) {
      await this.locationService.checkAndNotifyUnusualLocation(
        user,
        ip,
        new Date(),
      );
    }

    return user;
  }

  /**
   * Handle and log failed login attempts with account lock logic.
   */
  private async handleLoginFailure(
    identifier: string,
    ip: string,
    userAgent: string,
    message: string,
  ): Promise<void> {
    await this.loginAttemptService.createAttempt({
      email: identifier,
      ip,
      userAgent,
      success: false,
      authProvider: 'mtn-ad',
      message,
    });

    const failedAttempts =
      await this.loginAttemptService.countRecentFailedAttempts(identifier, 15);

    if (failedAttempts >= 3) {
      const user = await this.userService.findAuthUser(identifier);
      if (user) {
        await this.userService.lockUser(
          user.id,
          30,
          'Too many failed login attempts',
        );

        await this.auditService.logAuthenticationEvent({
          username: identifier,
          action: AuditActionEnum.ACCOUNT_LOCKED,
          success: false,
          reason: `Account locked after ${failedAttempts} failed attempts`,
          ipAddress: ip,
        });

        this.logger.warn(
          `Account ${identifier} locked after ${failedAttempts} failed attempts`,
        );
      }
    }

    await this.auditService.logAuthenticationEvent({
      username: identifier,
      action: AuditActionEnum.LOGIN_FAILED,
      success: false,
      reason: message,
      ipAddress: ip,
    });
  }
}
