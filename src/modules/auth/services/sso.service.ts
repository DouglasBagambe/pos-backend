import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { AuditService } from 'src/modules/audit/audit.service';
import { OtpService } from './otp.service';
import { TotpService } from './totp.service';
import { LocationService } from './location.service';
import { User } from 'src/modules/users/entities/user.entity';
import { LoginAttemptService } from './login-attempt.service';
import { OtpMethod, UserStatus } from 'src/commons/shared/enums/user.enums';
import { UserService } from 'src/modules/users/services/users.service';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';

interface SSOProfile {
  id: string;
  email: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  provider: 'microsoft' | 'google';
}

@Injectable()
export class SSOService {
  private readonly logger = new Logger(SSOService.name);

  constructor(
    private readonly userService: UserService,
    private readonly loginAttemptService: LoginAttemptService,
    private readonly auditService: AuditService,
    private readonly otpService: OtpService,
    private readonly totpService: TotpService,
    private readonly locationService: LocationService,
  ) {}

  async initiateLogin(
    profile: SSOProfile,
    ip: string,
    userAgent: string,
  ): Promise<{ requiresOtp: boolean; requiresTotp: boolean; userId?: string }> {
    const email = profile.email.toLowerCase();

    // Step 1: Find user in local database
    const user = await this.userService.findByEmail(email);

    if (!user) {
      await this.handleSSOFailure(
        email,
        ip,
        userAgent,
        profile.provider,
        'User not found in system',
      );
      throw new UnauthorizedException(
        'Your email must be added and approved by a tenant administrator',
      );
    }

    // Step 2: Check if user is an MTN internal user
    if (user.isMtnUser()) {
      await this.handleSSOFailure(
        email,
        ip,
        userAgent,
        profile.provider,
        'MTN users must use AD authentication',
      );
      throw new BadRequestException(
        'MTN employees must use username and password authentication',
      );
    }

    // Step 3: Check account status
    if (!user.canLogin()) {
      await this.handleSSOFailure(
        email,
        ip,
        userAgent,
        profile.provider,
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

      if (user.status === 'pending') {
        throw new UnauthorizedException(
          'Your account is pending approval by a tenant administrator',
        );
      }

      throw new UnauthorizedException(
        `Account is ${user.status.toLowerCase()}. Contact your tenant administrator.`,
      );
    }

    // Step 4: Update user info from SSO profile
    if (!user.firstname && profile.name) {
      const names = profile.name.split(' ');
      user.firstname = names[0];
      user.lastname = names.slice(1).join(' ');
    } else if (profile.firstName && profile.lastName) {
      user.firstname = profile.firstName;
      user.lastname = profile.lastName;
    }

    user.externalId = profile.id;
    user.authProvider = profile.provider;

    if (user.status === UserStatus.APPROVED) {
      user.status = UserStatus.ACTIVE;
    }

    await this.userService.saveUpdatedUser(user);

    // Step 5: Check if 2FA is required
    const requiresOtp = user.otpEnabled;
    const requiresTotp = user.totpEnabled;

    if (requiresOtp || requiresTotp) {
      // Send OTP if enabled
      if (requiresOtp) {
        const otpMethod: OtpMethod =
          user.otpMethod === OtpMethod.TOTP ? OtpMethod.EMAIL : user.otpMethod;
        await this.otpService.generateAndSendOtp(user.id, otpMethod);
      }

      return {
        requiresOtp,
        requiresTotp,
        userId: user.id,
      };
    }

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
      authProvider: user.authProvider,
      message: `${user.authProvider.toUpperCase()} SSO authentication successful`,
      userId: user.id,
    });

    await this.auditService.logAuthenticationEvent({
      username: user.email,
      action: AuditActionEnum.LOGIN_SUCCESS,
      success: true,
      reason: `Successful ${user.authProvider} SSO login`,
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

  private async handleSSOFailure(
    email: string,
    ip: string,
    userAgent: string,
    provider: string,
    message: string,
  ): Promise<void> {
    // Log failed attempt
    await this.loginAttemptService.createAttempt({
      email,
      ip,
      userAgent,
      success: false,
      authProvider: provider,
      message: `${provider.toUpperCase()} SSO: ${message}`,
    });

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: email,
      action: AuditActionEnum.LOGIN_FAILED,
      success: false,
      reason: `${provider} SSO failed: ${message}`,
      ipAddress: ip,
    });
  }
}
