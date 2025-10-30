import {
  Injectable,
  Logger,
  NotAcceptableException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserService } from 'src/modules/users/services/users.service';
import { JwtService } from '@nestjs/jwt';
import { LoginDto } from '../dto/login.dto';
import { User } from 'src/modules/users/entities/user.entity';
import * as bcrypt from 'bcryptjs';
import { LdapService } from './ldap.service';
import { AuditService } from 'src/modules/audit/audit.service';
import { LoginAttemptService } from 'src/modules/users/services/login-attempt.service';
import { generateSecureOTP } from 'src/commons/utils/generateOTp';
import { EmailService } from 'src/modules/notification/services/email.service';
import { join } from 'path';
import { promises as fs } from 'fs';
import { LdapApiService } from './ldap-api.service';
import { UserRole } from 'src/commons/shared/enums/user-role.enum';
import { LoginAttemptEntity } from 'src/modules/users/entities/login-attempts.entity';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly loginAttemptService: LoginAttemptService,
    private readonly mailerService: MailerService,
    private readonly ldapApiService: LdapApiService,
  ) {}

  async login(loginDto: LoginDto, ip: string, userAgent: string): Promise<any> {
    const { email, phoneNumber, password } = loginDto;
    const identifier = (email || phoneNumber)?.toLowerCase();

    if (!identifier) {
      throw new UnauthorizedException('You must provide an email or phone');
    }

    const attempt = await this.loginAttemptService.logAttempt({
      email: identifier,
      otp: generateSecureOTP(),
      ipAddress: ip,
      userAgent,
      success: true,
      message: 'Login attempt started',
    });

    try {
      const user = await this.userService.findAuthUser(identifier);
      
      if (!user) return this.handleLoginFailure(attempt, identifier, ip, 'User not found', true);

      attempt.user = user;
      await this.loginAttemptService.update(attempt);
      const recentFailedAttempts = await this.loginAttemptService.countRecentFailedAttempts(
        identifier,
        10,
      );
      if(user.accountStatus ==="Pending") {
        return this.handleLoginFailure(attempt, identifier, ip, 'User account is pending approval', true);
      }

      if(user.accountStatus==="Banned") {
        return this.handleLoginFailure(attempt, identifier, ip, 'User account is banned', true);
      }
      // Auto-unlock if lock expired
      if (user.lockedUntil && user.lockedUntil < new Date()) {
        await this.userService.unlockAccount(user.email);
        this.logger.log(`User ${identifier} was auto-unlocked`);
      }

      if (this.isDeactivated(user)) {
        return this.handleDeactivatedUser(user, attempt, ip, identifier);
      }

      if (this.isAccountCurrentlyLocked(user)) {
        return this.handleLockResponse(user, attempt, ip, identifier);
      }

      if (recentFailedAttempts >= 3) {
        return this.lockUser(user, attempt, ip, identifier, 'Too many failed login attempts');
      }

      if (user.email.includes('@postbank.co.ug') && user.roles[0].name !== UserRole.SUPER_ADMIN) {
        const isAuthenticated = await this.ldapApiService.authenticate(user.email, password);
        if (!isAuthenticated) {
          return this.handleInvalidCredentials(user, attempt, ip, identifier, recentFailedAttempts);
        }
        this.markSuccess(user, attempt, ip, identifier);

        return this.sendOTP(user, attempt);
      }
      // check if user has a password set
      if (!user.password) {
        return this.handleLoginFailure(attempt, identifier, ip, 'User has no password set', true);
      }
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return this.handleInvalidCredentials(user, attempt, ip, identifier, recentFailedAttempts);
      }

      this.markSuccess(user, attempt, ip, identifier);
      return this.sendOTP(user, attempt);
    } catch (error) {
      await this.handleLoginError(error, loginDto, ip);
      throw error;
    }
  }

  async logout(userId: number): Promise<void> {
    const user = await this.userService.findOne(userId);
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }
    user.isOnline = false;
    user.lastSeen = new Date();
    await this.userService.saveUpdatedUser(user);
  }

  async verifyToken(token: string): Promise<{ sub: number; email: string }> {
    try {
      const payload = await this.jwtService.decode(token);
      const payload2 = await this.jwtService.verifyAsync(token);
      const payload3 = await this.jwtService.verify(token);
      console.log(`Payload: ${JSON.stringify(payload)}`);
      console.log(`Payload2: ${JSON.stringify(payload2)}`);
      console.log(`Payload3: ${JSON.stringify(payload3)}`);
      if (!payload || !payload.sub) {
        throw new UnauthorizedException('Invalid token');
      }
      return payload;
    } catch (error) {
      this.logger.error(`Token verification failed: ${error.message}`);
      throw new UnauthorizedException('Invalid token');
    }
  }

  // Verify OTP code
  async verifyOTP(verifyCodeDto: {
    code: string;
    email?: string;
  }): Promise<{ user: User; access_token: string }> {
    try {
      const { code, email } = verifyCodeDto;
      if (!code || !email) {
        throw new UnauthorizedException('Code and email are required');
      }

      // Find user by email
      const user = await this.loginAttemptService.verifyLastSuccessfulAttempt(email, code);
      if (!user) {
        throw new NotFoundException(`Code not verified for email: ${email}`);
      }
      if (!user) {
        throw new UnauthorizedException('Invalid OTP code');
      }
      // Update user status to verified
      // Generate JWT token
      const payload = { email: user.email, sub: user.id };
      const access_token = this.jwtService.sign(payload);

      return { user, access_token };
    } catch (error) {
      this.logger.error(`OTP verification failed for user: ${verifyCodeDto.email}`, error.stack);
      throw new UnauthorizedException(error.message);
    }
  }

  async sendOTP(user: User, attempt?: LoginAttemptEntity): Promise<string> {
    try {
      this.logger.debug(`Sending OTP to ${user.email}`);
      const code = generateSecureOTP();
      attempt.otp = code;
      attempt.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry
      attempt.isOtpVerified = false;
      attempt.otpVerified = null;
      attempt.otpUsageCount = 0; // Reset usage count
      await this.loginAttemptService.update(attempt);

      // Send OTP via email
      const emailData = {
        name: user?.getDisplayName(),
        otp: code,
      };


      const otpSent = await this.mailerService.sendMail({
        to: user.email,
        subject: 'Your OTP Code',
        template: 'otp',
        context: emailData,
      });

      this.logger.debug(`OTP sent to ${user.email}: ${JSON.stringify(otpSent, null, 2)}`);
      return `OTP sent successfully to ${user.email}`;
    } catch (err) {
      throw new NotFoundException(err.message);
    }
  }

  async sendOTPToUser(email: string): Promise<string> {
    const user = await this.userService.findAuthUser(email);
    if (!user) {
      throw new NotFoundException(`User with email ${email} not found`);
    }

    if (this.isAccountCurrentlyLocked(user)) {
      throw new UnauthorizedException(
        `Your account is locked until ${user.lockedUntil.toISOString()}`,
      );
    }
    if (this.isDeactivated(user)) {
      throw new UnauthorizedException('Your account is deactivated');
    }

    // get last login attempt
    const attempt = await this.loginAttemptService.getLastAttempt(email);
    if (!attempt) {
      throw new NotFoundException(`No login attempt found for user ${email}`);
    }
    return this.sendOTP(user, attempt);
  }

  private isAccountCurrentlyLocked(user: User): boolean {
    return (
      user.accountStatus === 'Locked' ||
      (user.isLocked && user.lockedUntil && user.lockedUntil > new Date())
    );
  }

  private isDeactivated(user: User): boolean {
    return ['Suspended'].includes(user.accountStatus);
  }

  private async lockUser(
    user: User,
    attempt: LoginAttemptEntity,
    ip: string,
    identifier: string,
    reason: string,
  ) {
    user.isLocked = true;
    user.lockedUntil = new Date(Date.now() + 5 * 60 * 1000);
    user.lastSeen = new Date();
    user.accountStatus = 'Locked';
    await this.userService.saveUpdatedUser(user);

    attempt.success = false;
    attempt.message = `Locked: ${reason}, until ${user.lockedUntil}`;
    attempt.status = 'failed';
    await this.loginAttemptService.updateLastAttempt(attempt, attempt.id);

    this.logger.warn(`User ${identifier} locked: ${reason}`);
    this.auditService.logSecurityEvent(user.getDisplayName(), 'Login Attempt', ip, reason);

    throw new UnauthorizedException(`Your account is locked until ${user.lockedUntil}`);
  }

  private async handleInvalidCredentials(
    user: User,
    attempt: LoginAttemptEntity,
    ip: string,
    identifier: string,
    attempts: number,
  ) {
    this.auditService.logAuthenticationEvent(identifier, 'Invalid credentials', false, ip);
    if (attempts >= 3) {
      return this.lockUser(user, attempt, ip, identifier, 'Too many failed login attempts');
    }
    attempt.success = false;
    attempt.message = 'Invalid credentials';
    attempt.status = 'failed';
    await this.loginAttemptService.updateLastAttempt(attempt, attempt.id);
    throw new UnauthorizedException('Invalid credentials');
  }

  private async handleDeactivatedUser(
    user: User,
    attempt: LoginAttemptEntity,
    ip: string,
    identifier: string,
  ) {
    const msg = 'User account is deactivated';
    this.logger.warn(msg);
    this.auditService.logAuthenticationEvent(identifier, msg, false, ip);
    this.auditService.logSecurityEvent(user.getDisplayName(), 'Login Attempt', ip, msg);
    return this.lockUser(user, attempt, ip, identifier, msg);
  }

  private async handleLockResponse(
    user: User,
    attempt: LoginAttemptEntity,
    ip: string,
    identifier: string,
  ) {
    const now = new Date();
    const currentLock =
      user.lockedUntil instanceof Date && !isNaN(user.lockedUntil.getTime())
        ? user.lockedUntil
        : now;

    user.lockedUntil = new Date(currentLock.getTime() + 30 * 60 * 1000); // Extend by 30 min
    user.lastSeen = now;

    const msg = `Account locked until ${user.lockedUntil.toISOString()}`;
    this.logger.warn(msg);

    await this.userService.saveUpdatedUser(user);

    attempt.success = false;
    attempt.message = msg;
    attempt.status = 'failed';
    await this.loginAttemptService.updateLastAttempt(attempt, attempt.id);

    throw new UnauthorizedException(msg);
  }

  private async handleLoginFailure(
    attempt: LoginAttemptEntity,
    identifier: string,
    ip: string,
    message: string,
    notFound = false,
  ) {
    this.logger.warn(`Login attempt failed: ${message}`);
    this.auditService.logAuthenticationEvent(identifier, message, false, ip);
    attempt.success = false;
    attempt.message = message;
    attempt.status = 'failed';
    await this.loginAttemptService.updateLastAttempt(attempt, attempt.id);
    throw notFound ? new NotFoundException(message) : new UnauthorizedException(message);
  }

  private async handleLoginError(error: any, loginDto: LoginDto, ip: string) {
    const identifier = loginDto.email || loginDto.phoneNumber;
    if (error instanceof UnauthorizedException || error instanceof NotAcceptableException) {
      const attempts = await this.loginAttemptService.countRecentFailedAttempts(identifier, 10);
      if (attempts >= 3) {
        const user = await this.userService.findAuthUser(identifier);
        if (user) {
          user.isLocked = true;
          user.lockedUntil = new Date(Date.now() + 5 * 60 * 1000);
          user.lastSeen = new Date();
          user.accountStatus = 'Locked';
          await this.userService.saveUpdatedUser(user);
        }
      }
    }

    this.logger.error(`Login failed for user: ${identifier}`, error.stack);
    this.auditService.logAuthenticationEvent(
      identifier,
      `Login error: ${error.message}`,
      false,
      ip,
    );
  }

  private async markSuccess(
    user: User,
    attempt: LoginAttemptEntity,
    ip: string,
    identifier: string,
  ) {
    user.lastLoginAt = new Date();
    user.isOnline = true;
    user.lastSeen = new Date();
    // Update user status to online and last seen
    await this.userService.saveUpdatedUser(user);

    attempt.success = true;
    attempt.message = `Login successful for user: ${user.email}`;
    attempt.status = 'success';
    await this.loginAttemptService.updateLastAttempt(attempt, attempt.id);

    this.logger.debug(`Login successful for user: ${user.email}`);
    this.auditService.logAuthenticationEvent(identifier, 'Login successful', true, ip);
    this.auditService.logSecurityEvent(
      user.getDisplayName(),
      'Login Attempt',
      ip,
      'Login successful',
    );
  }
}
