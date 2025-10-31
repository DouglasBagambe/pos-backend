import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { User } from 'src/database/entities/user.entity';
import { UserService } from '../users/users.service';
import { EmailService } from '../notifications/email.service';
import { SmsService } from '../notifications/sms.service';
import { AuditService } from '../audit/audit.service';
import { AuditActionEnum } from 'src/common/constants/audit.enum';
import { OtpMethod } from 'src/common/constants/users.enum';

interface OTPRecord {
  code: string;
  expiresAt: Date;
  attempts: number;
  contact: string;
  contactType: OtpMethod;
}

interface TempToken {
  token: string;
  userId: string;
  contact: string;
  expiresAt: Date;
  purpose: 'activation' | 'reset';
}

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly OTP_EXPIRY_MINUTES = 10;
  private readonly MAX_OTP_ATTEMPTS = 3;
  private readonly TEMP_TOKEN_EXPIRY_MINUTES = 15;
  private readonly PASSWORD_EXPIRY_DAYS = 30;
  private readonly PASSWORD_HISTORY_COUNT = 5;

  // In-memory stores (use Redis in production)
  private readonly otpStore = new Map<string, OTPRecord>();
  private readonly tempTokenStore = new Map<string, TempToken>();

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly userService: UserService,
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
    private readonly auditService: AuditService,
  ) {
    // Clean up expired records every 5 minutes
    setInterval(() => this.cleanupExpiredRecords(), 5 * 60 * 1000);
  }

  /**
   * Send OTP for password reset
   */
  async sendPasswordResetOTP(
    contact: string,
    contactType: OtpMethod,
    ip?: string,
  ): Promise<{ message: string; expiresIn: number }> {
    // Find user by contact
    let user: User;

    if (contactType === OtpMethod.EMAIL) {
      user = await this.userRepository.findOne({
        where: { email: contact.toLowerCase() },
      });
    } else {
      user = await this.userRepository.findOne({
        where: { phoneNumber: contact },
      });
    }

    if (!user) {
      this.logger.warn(
        `Password reset OTP requested for non-existent contact: ${contact}`,
      );
      // Don't reveal if user exists - return success anyway
      return {
        message: 'If the account exists, a verification code has been sent.',
        expiresIn: this.OTP_EXPIRY_MINUTES * 60,
      };
    }

    // Check if user is active
    if (!user.isActive()) {
      throw new BadRequestException(
        'Account is not active. Please contact your administrator.',
      );
    }

    // Check if user is locked
    if (user.isLocked && user.lockedUntil) {
      const minutesLeft = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000,
      );
      throw new BadRequestException(
        `Account is locked. Try again in ${minutesLeft} minutes.`,
      );
    }

    // Check if user is using password authentication
    if (user.authProvider !== 'local' && user.authProvider !== 'password') {
      throw new BadRequestException(
        `This account uses ${user.authProvider} authentication. Password reset is not available.`,
      );
    }

    // Generate 6-digit OTP
    const otpCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(
      Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // Store OTP
    const otpKey = `reset:${contact.toLowerCase()}`;
    this.otpStore.set(otpKey, {
      code: otpCode,
      expiresAt,
      attempts: 0,
      contact: contact.toLowerCase(),
      contactType,
    });

    // Send OTP
    if (contactType === 'email') {
      await this.emailService.sendPasswordResetOtp(user, otpCode);
    } else if (contactType === OtpMethod.SMS && user.phoneNumber) {
      await this.smsService.sendPasswordResetOtp(user.phoneNumber, otpCode);
    }

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: contact,
      action: AuditActionEnum.PASSWORD_RESET_OTP_SENT,
      success: true,
      reason: `Password reset OTP sent via ${contactType}`,
      ipAddress: ip || 'unknown',
    });

    this.logger.log(`Password reset OTP sent to ${contact} via ${contactType}`);

    return {
      message: `Verification code sent to your ${contactType}`,
      expiresIn: this.OTP_EXPIRY_MINUTES * 60,
    };
  }

  /**
   * Verify OTP for password reset
   */
  async verifyPasswordResetOTP(
    contact: string,
    otp: string,
    ip?: string,
  ): Promise<{ message: string; tempToken: string; expiresIn: number }> {
    const otpKey = `reset:${contact.toLowerCase()}`;
    const otpRecord = this.otpStore.get(otpKey);

    if (!otpRecord) {
      throw new BadRequestException(
        'No verification code found. Please request a new one.',
      );
    }

    // Check expiration
    if (otpRecord.expiresAt < new Date()) {
      this.otpStore.delete(otpKey);
      throw new BadRequestException(
        'Verification code has expired. Please request a new one.',
      );
    }

    // Check max attempts
    if (otpRecord.attempts >= this.MAX_OTP_ATTEMPTS) {
      this.otpStore.delete(otpKey);
      throw new BadRequestException(
        'Maximum verification attempts exceeded. Please request a new code.',
      );
    }

    // Verify OTP
    if (otpRecord.code !== otp) {
      otpRecord.attempts++;
      this.otpStore.set(otpKey, otpRecord);

      const remainingAttempts = this.MAX_OTP_ATTEMPTS - otpRecord.attempts;
      throw new BadRequestException(
        `Invalid verification code. ${remainingAttempts} attempts remaining.`,
      );
    }

    // Find user
    let user: User;
    if (otpRecord.contactType === 'email') {
      user = await this.userRepository.findOne({
        where: { email: contact.toLowerCase() },
      });
    } else {
      user = await this.userRepository.findOne({
        where: { phoneNumber: contact },
      });
    }

    if (!user) {
      throw new BadRequestException('User not found.');
    }

    // Generate temporary token
    const tempToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiresAt = new Date(
      Date.now() + this.TEMP_TOKEN_EXPIRY_MINUTES * 60 * 1000,
    );

    this.tempTokenStore.set(tempToken, {
      token: tempToken,
      userId: user.id,
      contact: contact.toLowerCase(),
      expiresAt: tokenExpiresAt,
      purpose: 'reset',
    });

    // Clear OTP
    this.otpStore.delete(otpKey);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: contact,
      action: AuditActionEnum.PASSWORD_RESET_OTP_VERIFIED,
      success: true,
      reason: 'Password reset OTP verified successfully',
      ipAddress: ip || 'unknown',
    });

    this.logger.log(`Password reset OTP verified for ${contact}`);

    return {
      message: 'Verification successful',
      tempToken,
      expiresIn: this.TEMP_TOKEN_EXPIRY_MINUTES * 60,
    };
  }

  /**
   * Complete password reset
   */
  async resetPassword(
    tempToken: string,
    newPassword: string,
    ip?: string,
  ): Promise<{ message: string }> {
    // Validate temp token
    const tokenRecord = this.tempTokenStore.get(tempToken);

    if (!tokenRecord) {
      throw new UnauthorizedException('Invalid or expired reset token.');
    }

    if (tokenRecord.expiresAt < new Date()) {
      this.tempTokenStore.delete(tempToken);
      throw new UnauthorizedException('Reset token has expired.');
    }

    if (tokenRecord.purpose !== 'reset') {
      throw new UnauthorizedException('Invalid token purpose.');
    }

    // Find user
    const user = await this.userRepository.findOne({
      where: { id: tokenRecord.userId },
    });

    if (!user) {
      throw new BadRequestException('User not found.');
    }

    // Validate password strength
    this.validatePasswordStrength(newPassword);

    // Check password history (can't reuse last 5 passwords)
    await this.checkPasswordHistory(user, newPassword);

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password history
    let passwordHistory: string[] = [];
    try {
      passwordHistory = user.passwordHistory
        ? JSON.parse(user.passwordHistory)
        : [];
    } catch (e) {
      passwordHistory = [];
    }

    // Add new password to history and keep only last 5
    passwordHistory.push(hashedPassword);
    if (passwordHistory.length > this.PASSWORD_HISTORY_COUNT) {
      passwordHistory = passwordHistory.slice(-this.PASSWORD_HISTORY_COUNT);
    }

    // Update user
    user.password = hashedPassword;
    user.passwordCreatedAt = new Date();
    user.passwordExpiresAt = new Date(
      Date.now() + this.PASSWORD_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
    );
    user.passwordHistory = JSON.stringify(passwordHistory);

    // Reset failed login attempts if any
    user.failedLoginAttempts = 0;
    user.isLocked = false;
    user.lockedUntil = null;

    await this.userRepository.save(user);

    // Clear temp token
    this.tempTokenStore.delete(tempToken);

    // Log audit event
    await this.auditService.logAuthenticationEvent({
      username: user.email,
      action: AuditActionEnum.USER_PASSWORD_RESET_COMPLETED,
      success: true,
      reason: 'Password reset successfully',
      ipAddress: ip || 'unknown',
    });

    // Send confirmation email
    await this.emailService.sendPasswordResetConfirmation(user);

    this.logger.log(`Password reset for user ${user.email}`);

    return {
      message: 'Password reset successfully',
    };
  }

  /**
   * Get password reset reminder (days until expiration)
   */
  async getPasswordResetReminder(userId: string): Promise<{
    daysUntilExpiration: number;
    passwordExpiresAt: Date;
    requiresReset: boolean;
  }> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('User not found.');
    }

    if (!user.passwordExpiresAt) {
      return {
        daysUntilExpiration: -1,
        passwordExpiresAt: null,
        requiresReset: false,
      };
    }

    const now = new Date();
    const expiresAt = user.passwordExpiresAt;
    const daysUntilExpiration = Math.ceil(
      (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );
    const requiresReset = daysUntilExpiration <= 0;

    return {
      daysUntilExpiration,
      passwordExpiresAt: expiresAt,
      requiresReset,
    };
  }

  /**
   * Check if password has expired
   */
  async checkPasswordExpiration(userId: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user || !user.passwordExpiresAt) {
      return false;
    }

    return user.passwordExpiresAt < new Date();
  }

  /**
   * Check if new password was used before (last 5 passwords)
   */
  private async checkPasswordHistory(
    user: User,
    newPassword: string,
  ): Promise<void> {
    if (!user.passwordHistory) {
      return;
    }

    let passwordHistory: string[] = [];
    try {
      passwordHistory = JSON.parse(user.passwordHistory);
    } catch (e) {
      return;
    }

    for (const oldHash of passwordHistory) {
      const isMatch = await bcrypt.compare(newPassword, oldHash);
      if (isMatch) {
        throw new BadRequestException(
          'Cannot reuse any of your last 5 passwords. Please choose a different password.',
        );
      }
    }
  }

  /**
   * Validate password strength
   */
  private validatePasswordStrength(password: string): void {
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

    // Check for common passwords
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

  /**
   * Clean up expired OTPs and tokens
   */
  private cleanupExpiredRecords(): void {
    const now = new Date();
    let cleanedOtps = 0;
    let cleanedTokens = 0;

    // Clean expired OTPs
    for (const [key, record] of this.otpStore.entries()) {
      if (record.expiresAt < now) {
        this.otpStore.delete(key);
        cleanedOtps++;
      }
    }

    // Clean expired tokens
    for (const [key, record] of this.tempTokenStore.entries()) {
      if (record.expiresAt < now) {
        this.tempTokenStore.delete(key);
        cleanedTokens++;
      }
    }

    if (cleanedOtps > 0 || cleanedTokens > 0) {
      this.logger.debug(
        `Cleaned up ${cleanedOtps} expired OTPs and ${cleanedTokens} expired tokens`,
      );
    }
  }
}
