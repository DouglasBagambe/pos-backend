import {
  Injectable,
  BadRequestException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { User } from 'src/modules/users/entities/user.entity';
import { AuditService } from '../../audit/audit.service';
import { OtpMethod, UserStatus } from 'src/commons/shared/enums/user.enums';
import { OtpService } from './otp.service';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';
import { UserService } from '../../users/services/users.service';
import { EmailService } from 'src/notifications/email.service';
import { SmsService } from 'src/notifications/sms.service';

@Injectable()
export class ActivationService {
  private readonly logger = new Logger(ActivationService.name);
  private readonly OTP_EXPIRY_MINUTES = 10;
  private readonly MAX_OTP_ATTEMPTS = 3;
  private readonly TEMP_TOKEN_EXPIRY_MINUTES = 15;

  constructor(
    private readonly userService: UserService,
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
    private readonly auditService: AuditService,
    private readonly redisOtpService: OtpService,
  ) {}

  /**
   * Send OTP for account activation (using Redis)
   */
  async sendActivationOTP(
    contact: string,
    contactType: OtpMethod,
    ip?: string,
  ): Promise<{ message: string; expiresIn: number }> {
    // Find user by contact
    let user: User;

    if (contactType === OtpMethod.EMAIL) {
      user = await this.userService.findByEmail(contact.toLowerCase());
    } else {
      user = await this.userService.findByPhoneNumber(contact);
    }

    if (!user) {
      this.logger.warn(
        `Activation OTP requested for non-existent contact: ${contact}`,
      );
      return {
        message: 'If the account exists, a verification code has been sent.',
        expiresIn: this.OTP_EXPIRY_MINUTES * 60,
      };
    }

    // Check if user is pending activation
    if (
      user.status !== UserStatus.PENDING &&
      user.status !== UserStatus.APPROVED
    ) {
      throw new BadRequestException('This account is not pending activation.');
    }

    if (user.password) {
      throw new BadRequestException(
        'This account is already activated. Please use password reset if you forgot your password.',
      );
    }

    // Generate 6-digit OTP
    const otpCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(
      Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // Store OTP in Redis
    const otpKey = `activation:${contact.toLowerCase()}`;
    const stored = await this.redisOtpService.storeOTP(otpKey, {
      code: otpCode,
      expiresAt,
      attempts: 0,
      contact: contact.toLowerCase(),
      contactType,
    });
    console.log('OTP stored:', stored);

    // Send OTP
    if (contactType === OtpMethod.EMAIL) {
      await this.emailService.sendActivationOtp(user, otpCode);
    } else if (contactType === OtpMethod.SMS && user.phoneNumber) {
      await this.smsService.sendActivationOtp(user.phoneNumber, otpCode);
    }

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: contact,
      action: AuditActionEnum.ACTIVATION_OTP_SENT,
      success: true,
      reason: `Activation OTP sent via ${contactType}`,
      ipAddress: ip || 'unknown',
    });

    this.logger.log(`Activation OTP sent to ${contact} via ${contactType}`);

    return {
      message: `Verification code sent to your ${contactType}`,
      expiresIn: this.OTP_EXPIRY_MINUTES * 60,
    };
  }

  /**
   * Verify OTP for account activation (using Redis)
   */
  async verifyActivationOTP(
    contact: string,
    otp: string,
    ip?: string,
  ): Promise<{ message: string; tempToken: string; expiresIn: number }> {
    const otpKey = `activation:${contact.toLowerCase()}`;
    const otpRecord = await this.redisOtpService.getOTP(otpKey);
    console.log('Retrieved OTP record:', otpRecord);
    if (!otpRecord) {
      throw new BadRequestException(
        'No verification code found. Please request a new one.',
      );
    }

    // Check expiration
    if (otpRecord.expiresAt < new Date()) {
      await this.redisOtpService.deleteOTP(otpKey);
      throw new BadRequestException(
        'Verification code has expired. Please request a new one.',
      );
    }

    // Check max attempts
    if (otpRecord.attempts >= this.MAX_OTP_ATTEMPTS) {
      await this.redisOtpService.deleteOTP(otpKey);
      throw new BadRequestException(
        'Maximum verification attempts exceeded. Please request a new code.',
      );
    }

    // Verify OTP
    if (otpRecord.code !== otp) {
      await this.redisOtpService.incrementOTPAttempts(otpKey);

      const remainingAttempts =
        this.MAX_OTP_ATTEMPTS - (otpRecord.attempts + 1);
      throw new BadRequestException(
        `Invalid verification code. ${remainingAttempts} attempts remaining.`,
      );
    }

    // Find user
    let user: User;
    if (otpRecord.contactType === OtpMethod.EMAIL) {
      user = await this.userService.findByEmail(contact.toLowerCase());
    } else {
      user = await this.userService.findByPhoneNumber(contact.toLowerCase());
    }

    if (!user) {
      throw new BadRequestException('User not found.');
    }

    // Generate temporary token
    const tempToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiresAt = new Date(
      Date.now() + this.TEMP_TOKEN_EXPIRY_MINUTES * 60 * 1000,
    );

    await this.redisOtpService.storeTempToken(tempToken, {
      token: tempToken,
      userId: user.id,
      contact: contact.toLowerCase(),
      expiresAt: tokenExpiresAt,
      purpose: 'activation',
    });

    // Clear OTP
    await this.redisOtpService.deleteOTP(otpKey);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: contact,
      action: AuditActionEnum.ACTIVATION_OTP_VERIFIED,
      success: true,
      reason: 'OTP verified successfully',
      ipAddress: ip || 'unknown',
    });

    this.logger.log(`Activation OTP verified for ${contact}`);

    return {
      message: 'Verification successful',
      tempToken,
      expiresIn: this.TEMP_TOKEN_EXPIRY_MINUTES * 60,
    };
  }

  /**
   * Complete account activation (using Redis)
   */
  async activateAccount(
    tempToken: string,
    password: string,
    ip?: string,
  ): Promise<{ message: string; user: User }> {
    // Validate temp token from Redis
    const tokenRecord = await this.redisOtpService.getTempToken(tempToken);

    if (!tokenRecord) {
      throw new UnauthorizedException('Invalid or expired activation token.');
    }

    if (tokenRecord.expiresAt < new Date()) {
      await this.redisOtpService.deleteTempToken(tempToken);
      throw new UnauthorizedException('Activation token has expired.');
    }

    if (tokenRecord.purpose !== 'activation') {
      throw new UnauthorizedException('Invalid token purpose.');
    }

    // Find user
    const user = await this.userService.findById(tokenRecord.userId);

    if (!user) {
      throw new BadRequestException('User not found.');
    }

    // Check if already activated
    if (user.password) {
      throw new BadRequestException('Account is already activated.');
    }

    // Validate password strength
    this.validatePasswordStrength(password);

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Update user
    user.password = hashedPassword;
    user.status = UserStatus.ACTIVE;
    user.passwordCreatedAt = new Date();
    user.passwordExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    user.passwordHistory = JSON.stringify([hashedPassword]);

    await this.userService.updateUser(user.id, user, 'self-activation');

    // Clear temp token
    await this.redisOtpService.deleteTempToken(tempToken);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: user.email,
      action: AuditActionEnum.ACCOUNT_ACTIVATED,
      success: true,
      reason: 'Account activated successfully',
      ipAddress: ip || 'unknown',
    });

    // Send welcome email
    await this.emailService.sendWelcomeEmail(user);

    this.logger.log(`Account activated for user ${user.email}`);

    return {
      message: 'Account activated successfully',
      user,
    };
  }

  private validatePasswordStrength(password: string): void {
    // Same validation as before
    if (password.length < 8) {
      throw new BadRequestException(
        'Password must be at least 8 characters long',
      );
    }

    if (!/[A-Z]/.test(password)) {
      throw new BadRequestException(
        'Password must contain at least one uppercase letter',
      );
    }

    if (!/[a-z]/.test(password)) {
      throw new BadRequestException(
        'Password must contain at least one lowercase letter',
      );
    }

    if (!/\d/.test(password)) {
      throw new BadRequestException(
        'Password must contain at least one number',
      );
    }

    if (!/[^A-Za-z0-9]/.test(password)) {
      throw new BadRequestException(
        'Password must contain at least one special character',
      );
    }

    const commonPasswords = [
      'password',
      'password123',
      '12345678',
      'qwerty',
      'abc123',
    ];
    if (
      commonPasswords.some((common) => password.toLowerCase().includes(common))
    ) {
      throw new BadRequestException(
        'Password is too common. Please choose a stronger password.',
      );
    }
  }
}
