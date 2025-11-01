import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  BadRequestException,
  Headers,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { PasswordAuthService } from './services/password-auth.service';
import { LocalActiveDirectoryService } from './services/active-directory.service';
import { SSOService } from './services/sso.service';
import { OtpService } from './services/otp.service';
import { TotpService } from './services/totp.service';
import { ActivationService } from './services/activation.service';
import { PasswordResetService } from './services/password-reset.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';

import {
  VerifyOtpDto,
  VerifyTotpDto,
  SetPasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  EnableTotpDto,
  DisableTotpDto,
  ChangeOtpMethodDto,
  Toggle2FADto,
  SendActivationOTPDto,
  VerifyActivationOTPDto,
  ActivateAccountDto,
  SendPasswordResetOTPDto,
  VerifyPasswordResetOTPDto,
  ResetPasswordNewDto,
  UnifiedLoginDto,
} from './dto/auth.dto';
import { OtpMethod } from 'src/commons/shared/enums/user.enums';
import { UserService } from 'src/modules/users/services/users.service';
import { EmailService } from 'src/notifications/email.service';
import { JwtAuthGuard } from 'src/commons/guards/jwt-auth.guard';

@Controller('auth', )
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  constructor(
    private readonly passwordAuthService: PasswordAuthService,
    private readonly mtnAdService: LocalActiveDirectoryService,
    private readonly ssoService: SSOService,
    private readonly otpService: OtpService,
    private readonly totpService: TotpService,
    private readonly activationService: ActivationService,
    private readonly passwordResetService: PasswordResetService,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly emailService: EmailService,
  ) {}

  /**
   * Send OTP for account activation
   * POST /auth/activate/send-otp
   */
  @Post('activate/send-otp')
  @HttpCode(HttpStatus.OK)
  async sendActivationOTP(
    @Body() dto: SendActivationOTPDto,
    @Req() req: Request,
  ) {
    const ip = this.getClientIp(req);

    const result = await this.activationService.sendActivationOTP(
      dto.contact,
      dto.type,
      ip,
    );

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Verify OTP for account activation
   * POST /auth/activate/verify-otp
   */
  @Post('activate/verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyActivationOTP(
    @Body() dto: VerifyActivationOTPDto,
    @Req() req: Request,
  ) {
    const ip = this.getClientIp(req);

    const result = await this.activationService.verifyActivationOTP(
      dto.contact,
      dto.otp,
      ip,
    );

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Complete account activation
   * POST /auth/activate/complete
   */
  @Post('activate/complete')
  @HttpCode(HttpStatus.OK)
  async activateAccount(
    @Body() dto: ActivateAccountDto,
    @Headers('authorization') authHeader: string,
    @Req() req: Request,
  ) {
    const ip = this.getClientIp(req);

    // Extract temp token from Authorization header
    const tempToken = authHeader?.replace('Bearer ', '');
    if (!tempToken) {
      throw new UnauthorizedException('Authorization token required');
    }

    const result = await this.activationService.activateAccount(
      tempToken,
      dto.password,
      ip,
    );

    return {
      success: true,
      message: result.message,
      user: this.sanitizeUser(result.user),
    };
  }

  /**
   * Send OTP for password reset
   * POST /auth/password-reset/send-otp
   */
  @Post('password-reset/send-otp')
  @HttpCode(HttpStatus.OK)
  async sendPasswordResetOTP(
    @Body() dto: SendPasswordResetOTPDto,
    @Req() req: Request,
  ) {
    const ip = this.getClientIp(req);

    const result = await this.passwordResetService.sendPasswordResetOTP(
      dto.contact,
      dto.method,
      ip,
    );

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Verify OTP for password reset
   * POST /auth/password-reset/verify-otp
   */
  @Post('password-reset/verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyPasswordResetOTP(
    @Body() dto: VerifyPasswordResetOTPDto,
    @Req() req: Request,
  ) {
    const ip = this.getClientIp(req);

    const result = await this.passwordResetService.verifyPasswordResetOTP(
      dto.contact,
      dto.otp,
      ip,
    );

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Complete password reset
   * POST /auth/password-reset/complete
   */
  @Post('password-reset/complete')
  @HttpCode(HttpStatus.OK)
  async resetPasswordComplete(
    @Body() dto: ResetPasswordNewDto,
    @Headers('authorization') authHeader: string,
    @Req() req: Request,
  ) {
    const ip = this.getClientIp(req);

    // Extract temp token from Authorization header
    const tempToken = authHeader?.replace('Bearer ', '');
    if (!tempToken) {
      throw new UnauthorizedException('Authorization token required');
    }

    const result = await this.passwordResetService.resetPassword(
      tempToken,
      dto.newPassword,
      ip,
    );

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Get password reset reminder
   * GET /auth/password-reset/reminder
   */
  @Get('password-reset/reminder')
  @UseGuards(JwtAuthGuard)
  async getPasswordResetReminder(@Req() req: any) {
    const result = await this.passwordResetService.getPasswordResetReminder(
      req.user.id,
    );

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Check password expiration
   * GET /auth/password/expiration
   */
  @Get('password/expiration')
  @UseGuards(JwtAuthGuard)
  async checkPasswordExpiration(@Req() req: any) {
    const requiresReset =
      await this.passwordResetService.checkPasswordExpiration(req.user.id);

    return {
      success: true,
      requiresPasswordReset: requiresReset,
    };
  }

  /**
   * Unified Login - Routes to MTN AD or Local based on username
   * POST /auth/login
   *
   * Rules:
   * - If username ends with @mtn.com -> MTN AD
   * - If username has no @ (username only) -> MTN AD
   * - Otherwise -> Local Password Auth
   */
  @Post('login/password')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: UnifiedLoginDto, @Req() req: Request) {
    const ip = this.getClientIp(req);
    const userAgent = req.headers['user-agent'] || 'unknown';

    // Determine authentication method based on username
    const isMtnUser = this.isMtnIdentifier(loginDto.username);

    let result: {
      requiresOtp: boolean;
      requiresTotp: boolean;
      userId?: string;
    };

    // Route to appropriate authentication service
    if (isMtnUser) {
      // MTN AD Authentication
      this.logger.log(`MTN AD authentication for: ${loginDto.username}`);
      result = await this.mtnAdService.initiateLogin(
        loginDto.username,
        loginDto.password,
        ip,
        userAgent,
      );
    } else {
      // Local Password Authentication
      this.logger.log(`Local authentication for: ${loginDto.username}`);
      result = await this.passwordAuthService.initiateLogin(
        loginDto.username,
        loginDto.password,
        ip,
        userAgent,
      );

      // Check password expiration for local users only
      if (result.userId) {
        const requiresReset =
          await this.passwordResetService.checkPasswordExpiration(
            result.userId,
          );

        if (requiresReset) {
          return {
            success: true,
            requiresPasswordReset: true,
            userId: result.userId,
            authMethod: 'local',
            message: 'Your password has expired. Please reset it to continue.',
          };
        }
      }
    }

    // Handle 2FA requirement
    if (result.requiresOtp || result.requiresTotp) {
      return {
        success: true,
        requires2FA: true,
        requiresOtp: result.requiresOtp,
        requiresTotp: result.requiresTotp,
        userId: result.userId,
        authMethod: isMtnUser ? 'mtn-ad' : 'local',
        message: result.requiresOtp
          ? 'OTP sent to your email/phone'
          : 'Enter code from your authenticator app',
      };
    }

    // Complete login (no 2FA required)
    const authService = isMtnUser
      ? this.mtnAdService
      : this.passwordAuthService;

    const user = await authService.completeLogin(
      result.userId!,
      undefined,
      undefined,
      ip,
      userAgent,
    );

    const tokens = await this.generateTokens(user.id);

    return {
      success: true,
      user: this.sanitizeUser(user),
      authMethod: isMtnUser ? 'mtn-ad' : 'local',
      ...tokens,
    };
  }

  /**
   * Determine if username should use MTN AD authentication
   *
   * @param username - Username or email
   * @returns true if should use MTN AD, false for local auth
   */
  private isMtnIdentifier(username: string): boolean {
    // Remove whitespace
    const cleanIdentifier = username.trim().toLowerCase();

    // Check if it ends with @mtn.com
    if (cleanIdentifier.endsWith('@mtn.com')) {
      return true;
    }

    // Check if it's not an email (no @ symbol) - treat as username
    if (!cleanIdentifier.includes('@')) {
      return true;
    }

    // Otherwise, it's a regular email for local auth
    return false;
  }
  /**
   * Verify OTP/TOTP and complete login
   * POST /auth/verify-2fa
   */
  @Post('verify-2fa')
  @HttpCode(HttpStatus.OK)
  async verify2FA(
    @Body() verifyDto: VerifyOtpDto | VerifyTotpDto,
    @Req() req: Request,
  ) {
    const ip = this.getClientIp(req);
    const userAgent = req.headers['user-agent'] || 'unknown';

    const user = await this.userService.findById(verifyDto.userId);

    // Determine which service to use based on what the user has enabled
    let completeLoginService;
    if (user.authProvider === 'mtn-ad') {
      completeLoginService = this.mtnAdService;
    } else if (user.authProvider === 'local') {
      completeLoginService = this.passwordAuthService;
    } else {
      completeLoginService = this.ssoService;
    }

    const loggedInUser = await completeLoginService.completeLogin(
      verifyDto.userId,
      'otp' in verifyDto ? verifyDto.otp : undefined,
      'totpCode' in verifyDto ? verifyDto.totpCode : undefined,
      ip,
      userAgent,
    );

    const tokens = await this.generateTokens(loggedInUser.id);

    return {
      success: true,
      user: this.sanitizeUser(loggedInUser),
      ...tokens,
    };
  }

  /**
   * Resend OTP
   * POST /auth/resend-otp
   */
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  async resendOtp(@Body() body: { userId: string; method?: OtpMethod }) {
    const user = await this.userService.findById(body.userId);
    const otpMethod: OtpMethod =
      body.method &&
      (body.method === OtpMethod.EMAIL || body.method === OtpMethod.SMS)
        ? body.method
        : user.otpMethod === OtpMethod.EMAIL || user.otpMethod === OtpMethod.SMS
          ? user.otpMethod
          : OtpMethod.EMAIL;

    await this.otpService.generateAndSendOtp(body.userId, otpMethod);

    return {
      success: true,
      message: `OTP sent to your ${body.method || user.otpMethod}`,
    };
  }

  /**
   * Microsoft SSO callback
   * POST /auth/callback/microsoft
   */
  @Post('callback/microsoft')
  @HttpCode(HttpStatus.OK)
  async microsoftCallback(@Body() body: any, @Req() req: Request) {
    const ip = this.getClientIp(req);
    const userAgent = req.headers['user-agent'] || 'unknown';

    const profile = {
      id: body.id,
      email: body.email,
      name: body.displayName,
      firstName: body.givenName,
      lastName: body.surname,
      provider: 'microsoft' as const,
    };

    const result = await this.ssoService.initiateLogin(profile, ip, userAgent);

    if (result.requiresOtp || result.requiresTotp) {
      return {
        success: true,
        requires2FA: true,
        requiresOtp: result.requiresOtp,
        requiresTotp: result.requiresTotp,
        userId: result.userId,
      };
    }

    const user = await this.ssoService.completeLogin(
      result.userId!,
      undefined,
      undefined,
      ip,
      userAgent,
    );

    const tokens = await this.generateTokens(user.id);

    return {
      success: true,
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  /**
   * Google SSO callback
   * POST /auth/callback/google
   */
  @Post('callback/google')
  @HttpCode(HttpStatus.OK)
  async googleCallback(@Body() body: any, @Req() req: Request) {
    const ip = this.getClientIp(req);
    const userAgent = req.headers['user-agent'] || 'unknown';

    const profile = {
      id: body.sub,
      email: body.email,
      name: body.name,
      firstName: body.given_name,
      lastName: body.family_name,
      provider: 'google' as const,
    };

    const result = await this.ssoService.initiateLogin(profile, ip, userAgent);

    if (result.requiresOtp || result.requiresTotp) {
      return {
        success: true,
        requires2FA: true,
        requiresOtp: result.requiresOtp,
        requiresTotp: result.requiresTotp,
        userId: result.userId,
      };
    }

    const user = await this.ssoService.completeLogin(
      result.userId!,
      undefined,
      undefined,
      ip,
      userAgent,
    );

    const tokens = await this.generateTokens(user.id);

    return {
      success: true,
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  /**
   * Get current user
   * GET /auth/me
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getCurrentUser(@Req() req: any) {
    const user = await this.userService.findById(req.user.id);
    return {
      success: true,
      user: this.sanitizeUser(user),
    };
  }

  /**
   * Logout
   * POST /auth/logout
   */
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    // Clear cookies
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');

    // Update user online status
    await this.userService.updateOnlineStatus(req.user.id, false);

    return {
      success: true,
      message: 'Logged out successfully',
    };
  }

  /**
   * Refresh token
   * POST /auth/refresh
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request) {
    const refreshToken =
      req.cookies?.refresh_token || req.headers.authorization?.split(' ')[1];

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token not found');
    }

    try {
      const payload = this.jwtService.verify(refreshToken);
      const tokens = await this.generateTokens(payload.sub);

      return {
        success: true,
        ...tokens,
      };
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  /**
   * Set password for new external users (DEPRECATED - use activation flow)
   * POST /auth/set-password
   */
  @Post('set-password')
  @HttpCode(HttpStatus.OK)
  async setPassword(@Body() setPasswordDto: SetPasswordDto) {
    if (setPasswordDto.password !== setPasswordDto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    await this.userService.setPassword(
      setPasswordDto.token,
      setPasswordDto.password,
      setPasswordDto.token,
    );

    return {
      success: true,
      message: 'Password set successfully. You can now login.',
    };
  }

  /**
   * Forgot password (DEPRECATED - use password-reset flow)
   * POST /auth/forgot-password
   */
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    const user = await this.userService.findByEmail(forgotPasswordDto.email);

    if (user && user.authProvider === 'local') {
      const token = await this.userService.generatePasswordResetToken(user.id);
      await this.emailService.sendPasswordResetEmail(user, token);
    }

    // Always return success to prevent email enumeration
    return {
      success: true,
      message: 'If the email exists, a password reset link has been sent.',
    };
  }

  /**
   * Reset password (DEPRECATED - use password-reset flow)
   * POST /auth/reset-password
   */
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    if (resetPasswordDto.password !== resetPasswordDto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    await this.userService.setPassword(
      'userId',
      resetPasswordDto.password,
      resetPasswordDto.token,
    );

    return {
      success: true,
      message: 'Password reset successfully. You can now login.',
    };
  }

  /**
   * Generate TOTP secret and QR code
   * POST /auth/totp/generate
   */
  @Post('totp/generate')
  @UseGuards(JwtAuthGuard)
  async generateTotp(@Req() req: any) {
    const result = await this.totpService.generateTotpSecret(req.user.id);

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Enable TOTP
   * POST /auth/totp/enable
   */
  @Post('totp/enable')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async enableTotp(@Body() enableTotpDto: EnableTotpDto, @Req() req: any) {
    await this.totpService.verifyAndEnableTotp(
      req.user.id,
      enableTotpDto.verificationCode,
    );

    const user = await this.userService.findById(req.user.id);
    await this.emailService.sendTotpEnabledEmail(user);

    return {
      success: true,
      message: 'Two-factor authentication enabled successfully',
    };
  }

  /**
   * Disable TOTP
   * POST /auth/totp/disable
   */
  @Post('totp/disable')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async disableTotp(@Body() disableTotpDto: DisableTotpDto, @Req() req: any) {
    // Verify password and TOTP before disabling
    const user = await this.userService.findAuthUser(req.user.email);

    const isPasswordValid = await bcrypt.compare(
      disableTotpDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid password');
    }

    const isTotpValid = await this.totpService.verifyTotp(
      req.user.id,
      disableTotpDto.totpCode,
    );

    if (!isTotpValid) {
      throw new UnauthorizedException('Invalid TOTP code');
    }

    await this.totpService.disableTotp(req.user.id);

    return {
      success: true,
      message: 'Two-factor authentication disabled',
    };
  }

  /**
   * Toggle OTP on/off
   * POST /auth/otp/toggle
   */
  @Post('otp/toggle')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async toggleOtp(@Body() toggle2FADto: Toggle2FADto, @Req() req: any) {
    if (toggle2FADto.enabled) {
      await this.userService.enableOtp(req.user.id, toggle2FADto.method);
    } else {
      await this.userService.disableOtp(req.user.id);
    }

    return {
      success: true,
      message: `OTP ${toggle2FADto.enabled ? 'enabled' : 'disabled'}`,
    };
  }

  /**
   * Change OTP delivery method
   * POST /auth/otp/change-method
   */
  @Post('otp/change-method')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async changeOtpMethod(
    @Body() changeOtpMethodDto: ChangeOtpMethodDto,
    @Req() req: any,
  ) {
    await this.userService.updateUser(req.user.id, {
      otpMethod: changeOtpMethodDto.method,
    });

    return {
      success: true,
      message: `OTP delivery method changed to ${changeOtpMethodDto.method}`,
    };
  }

  private async generateTokens(userId: string) {
    const payload = { sub: userId };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  private sanitizeUser(user: any) {
    const { password, passwordResetToken, otpCode, totpSecret, ...sanitized } =
      user;
    return sanitized;
  }

  private getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.socket.remoteAddress || 'unknown';
  }
}
