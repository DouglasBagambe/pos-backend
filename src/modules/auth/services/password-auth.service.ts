import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

import { OtpService } from './otp.service';
import { TotpService } from './totp.service';
import { LocationService } from './location.service';
import * as bcrypt from 'bcryptjs';
import { AuditService } from 'src/modules/audit/audit.service';
import { LoginAttemptService } from './login-attempt.service';
import { User } from 'src/modules/users/entities/user.entity';
import { OtpMethod } from 'src/commons/shared/enums/user.enums';
import { UserService } from 'src/modules/users/services/users.service';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';

@Injectable()
export class PasswordAuthService {
  private readonly logger = new Logger(PasswordAuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly loginAttemptService: LoginAttemptService,
    private readonly auditService: AuditService,
    private readonly otpService: OtpService,
    private readonly totpService: TotpService,
    private readonly locationService: LocationService,
  ) {}

  async initiateLogin(
    email: string,
    password: string,
    ip: string,
    userAgent: string,
  ): Promise<{ requiresOtp: boolean; requiresTotp: boolean; userId?: string }> {
    // Step 1: Find user
    const user = await this.userService.findAuthUser(email);

    if (!user) {
      await this.handleLoginFailure(email, ip, userAgent, 'User not found');
      throw new UnauthorizedException('Invalid email or password');
    }

    // Step 2: Check if user is an MTN internal user
    if (user.isMtnUser()) {
      await this.handleLoginFailure(
        email,
        ip,
        userAgent,
        'MTN users must use AD authentication',
      );
      throw new BadRequestException(
        'MTN employees must use username and password via MTN AD',
      );
    }

    // Step 3: Check if user has set a password
    if (!user.password) {
      await this.handleLoginFailure(email, ip, userAgent, 'Password not set');
      throw new UnauthorizedException(
        'Please set your password using the link sent to your email',
      );
    }

    // Step 4: Check account status
    if (!user.canLogin()) {
      await this.handleLoginFailure(
        email,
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
        `Account is ${user.status.toLowerCase()}. Contact your tenant administrator.`,
      );
    }

    // Step 5: Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      await this.handleLoginFailure(email, ip, userAgent, 'Invalid password');
      throw new UnauthorizedException('Invalid email or password');
    }

    // Step 6: Password is correct - check if 2FA is required
    const requiresOtp = user.otpEnabled;
    const requiresTotp = user.totpEnabled;

    if (requiresOtp || requiresTotp) {
      // Send OTP if enabled
      if (requiresOtp) {
        if (
          user.otpMethod === OtpMethod.EMAIL ||
          user.otpMethod === OtpMethod.SMS
        ) {
          await this.otpService.generateAndSendOtp(
            user.id,
            user.otpMethod as OtpMethod,
          );
        } else {
          await this.otpService.generateAndSendOtp(user.id, OtpMethod.EMAIL);
        }
      }

      return {
        requiresOtp,
        requiresTotp,
        userId: user.id,
      };
    }

    // No 2FA required - complete login
    return {
      requiresOtp: false,
      requiresTotp: false,
    };
  }

  async completeLogin(
    userId: string,
    otp?: string,
    totpCode?: string,
    ip?: string,
    userAgent?: string,
  ): Promise<User> {
    const user = await this.userService.findById(userId);

    // Verify OTP if enabled
    if (user.otpEnabled && otp) {
      const isOtpValid = await this.otpService.verifyOtp(userId, otp);
      if (!isOtpValid) {
        throw new UnauthorizedException('Invalid OTP code');
      }
    }

    // Verify TOTP if enabled
    if (user.totpEnabled && totpCode) {
      const isTotpValid = await this.totpService.verifyTotp(userId, totpCode);
      if (!isTotpValid) {
        throw new UnauthorizedException('Invalid authenticator code');
      }
    }

    // Log successful login
    await this.loginAttemptService.createAttempt({
      email: user.email,
      ip: ip || 'unknown',
      userAgent: userAgent || 'unknown',
      success: true,
      authProvider: 'local',
      message: 'Password authentication successful',
      userId: user.id,
    });

    await this.auditService.logAuthenticationEvent({
      username: user.email,
      action: AuditActionEnum.LOGIN_SUCCESS,
      success: true,
      reason: 'Successful password login',
      ipAddress: ip || 'unknown',
    });

    await this.userService.updateLastLogin(user.id, ip || 'unknown');

    // Check for unusual location
    if (ip) {
      await this.locationService.checkAndNotifyUnusualLocation(
        user,
        ip,
        new Date(),
      );
    }

    return user;
  }

  private async handleLoginFailure(
    email: string,
    ip: string,
    userAgent: string,
    message: string,
  ): Promise<void> {
    // Log failed attempt
    await this.loginAttemptService.createAttempt({
      email,
      ip,
      userAgent,
      success: false,
      authProvider: 'local',
      message,
    });

    // Check if we need to lock the account
    const failedAttempts =
      await this.loginAttemptService.countRecentFailedAttempts(email, 15);

    if (failedAttempts >= 3) {
      const user = await this.userService.findAuthUser(email);
      if (user) {
        await this.userService.lockUser(
          user.id,
          30,
          'Too many failed login attempts',
        );

        await this.auditService.logAuthenticationEvent({
          username: email,
          action: AuditActionEnum.ACCOUNT_LOCKED,
          success: false,
          reason: `Account locked after ${failedAttempts} failed attempts`,
          ipAddress: ip,
        });

        this.logger.warn(
          `Account ${email} locked after ${failedAttempts} failed attempts`,
        );
      }
    }

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: email,
      action: AuditActionEnum.LOGIN_FAILED,
      success: false,
      reason: message,
      ipAddress: ip,
    });
  }
}
