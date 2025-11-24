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
  HttpException,
} from '@nestjs/common';
import { FastifyRequest, FastifyReply } from 'fastify';
import { PasswordAuthService } from './services/password-auth.service';
import { LocalActiveDirectoryService } from './services/active-directory.service';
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
  LoginUserResponseDto,
} from './dto/auth.dto';
import { AuthProvider, OtpMethod } from 'src/commons/shared/enums/user.enums';
import { UserService } from 'src/modules/users/services/users.service';
import { EmailService } from 'src/notifications/email.service';
import { JwtAuthGuard } from 'src/commons/guards/jwt-auth.guard';
import { Public } from 'src/commons/decorators/public.decorator';
import { ApiBody, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { LoginAttemptService } from './services/login-attempt.service';
import { AuthService } from './services/auth.service';
import { GoogleAuthGuard } from 'src/commons/guards/auth.google.guard';
import { MicrosoftAuthGuard } from 'src/commons/guards/auth.microsoft.guard';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  constructor(
    private readonly authService: AuthService,
    private readonly passwordAuthService: PasswordAuthService,
    private readonly mtnAdService: LocalActiveDirectoryService,
    private readonly otpService: OtpService,
    private readonly totpService: TotpService,
    private readonly activationService: ActivationService,
    private readonly passwordResetService: PasswordResetService,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly emailService: EmailService,
    private readonly loginAttemptService: LoginAttemptService,
  ) {}

  /**
   * Public Registration
   * POST /auth/register
   */
  @ApiOperation({ summary: 'Register new user account' })
  @ApiResponse({ status: 201, description: 'User registered successfully.' })
  @ApiResponse({ status: 400, description: 'Validation error.' })
  @ApiResponse({ status: 409, description: 'Email already exists.' })
  @Post('register')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: any) {
    try {
      const user = await this.userService.create({
        firstname: registerDto.firstname,
        lastname: registerDto.lastname,
        email: registerDto.email.toLowerCase(),
        password: registerDto.password,
        authProvider: AuthProvider.LOCAL,
        roles: [], // Default empty roles for public registration
      });

      return {
        statusCode: 201,
        message: 'User registered successfully',
        data: {
          id: user.id,
          email: user.email,
          firstname: user.firstname,
          lastname: user.lastname,
        },
      };
    } catch (error) {
      if (error.message?.includes('already exists')) {
        throw new HttpException(
          {
            statusCode: 409,
            message: 'Email already exists',
            error: 'Conflict',
          },
          HttpStatus.CONFLICT,
        );
      }
      throw new BadRequestException(error.message || 'Registration failed');
    }
  }

  /**
   * Unified Login - Routes to AD or Local based on user authProvider settings
   * POST /auth/login
   *
   * Rules:
   * - If user.authProvider = ACTIVE_DIRECTORY -> goes AD Auth
   * - If user.authProvider = LOCAL -> goes Local Password Auth
   * - Otherwise -> Local Password Auth
   */
  @ApiOperation({ summary: 'Unified Login -AD or Local Password' })
  @ApiResponse({ status: 200, description: 'User logged in successfully.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: UnifiedLoginDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) res: FastifyReply,
  ): Promise<LoginUserResponseDto> {
    try {
      const ip = this.getClientIp(req);
      const userAgent = req.headers['user-agent'] || 'unknown';
      let isAuthenticated: Boolean = false;
      const user = await this.userService.findAuthUser(loginDto.username);
      // Find local user
      if (!user) {
        await this.loginAttemptService.handleLoginFailure({
          username: loginDto.username,
          ip,
          userAgent,
          message: 'User not found',
        });
        throw new HttpException('User not found', HttpStatus.NOT_FOUND);
      }

      // Step 2: Check account status
      if (!user.canLogin()) {
        await this.loginAttemptService.handleLoginFailure({
          username: loginDto.username,
          ip,
          userAgent,
          message: `Account status: ${user.status}`,
        });

        if (user.isLocked && user.lockedUntil) {
          const minutesLeft = Math.ceil(
            (user.lockedUntil.getTime() - Date.now()) / 60000,
          );
          throw new HttpException(
            `Account is locked. Try again in ${minutesLeft} minutes.`,
            HttpStatus.UNAUTHORIZED,
          );
        }

        throw new HttpException(
          `Account is ${user.status.toLowerCase()}. Contact your administrator.`,
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (user.authProvider === AuthProvider.ACTIVE_DIRECTORY) {
        isAuthenticated = await this.mtnAdService.initiateLogin(user, {
          username: loginDto.username,
          password: loginDto.password,
          ip,
          userAgent,
          authProvider: AuthProvider.ACTIVE_DIRECTORY,
        });
      } else if (user.authProvider === AuthProvider.LOCAL) {
        isAuthenticated = await this.passwordAuthService.initiateLogin(user, {
          username: loginDto.username,
          password: loginDto.password,
          ip,
          userAgent,
          authProvider: AuthProvider.LOCAL,
        });
      }

      if (!isAuthenticated) {
        throw new HttpException(
          'Authentication failed, please check your credentials',
          HttpStatus.UNAUTHORIZED,
        );
      }
      this.logger.log(
        `User authenticated successfully, proceeding to login: ${user.username}`,
      );

      const result = await this.authService.login(
        user,
        req,
        user.authProvider,
        res,
      );
      this.logger.log(
        `Login successful for user: ${JSON.stringify(user.username, null, 2)}`,
      );
      return result;
    } catch (error) {
      this.logger.error(
        `Login error for ${loginDto.username}: ${error.message}`,
      );
      throw error;
    }
  }

  @ApiOperation({
    description:
      'Initiates Google OAuth2 Login by redirecting to the Google consent screen.',
    summary: 'Initiate Google OAuth2 Login',
  })
  @ApiBody({
    description: 'Redirects to Google OAuth2 consent screen.',
    schema: {
      type: 'object',
      properties: {
        redirectUri: {
          type: 'string',
          example: 'http://localhost:3000/auth/google/callback',
        },
      },
    },
  })
  @ApiResponse({
    status: 302,
    description: 'Redirect to Google OAuth2 consent screen.',
    headers: {
      Location: {
        description: 'URL to redirect the user to Google OAuth2 consent screen',
        schema: { type: 'string' },
      },
    },
  })
  @Public()
  @Get('google')
  @UseGuards(GoogleAuthGuard)
  async googleAuth(@Req() req: Request) {
    // Initiates Google OAuth flow
  }
  @Public()
  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async googleAuthRedirect(
    @Req() req: FastifyRequest,
    @Res() res: FastifyReply,
  ) {
    try {
      const { user } = req;
      const ip = this.getClientIp(req);
      const userAgent = req.headers['user-agent'] || 'unknown';

      // check if user exists
      if (!user) {
        throw new UnauthorizedException('Google authentication failed');
      }
      const existingUser = await this.userService.findAuthUser(user['email']);
      // Find local user
      if (!existingUser) {
        await this.loginAttemptService.handleLoginFailure({
          username: user.email,
          ip,
          userAgent,
          message: `User: ${user.email} not found`,
        });
        throw new HttpException(
          `User: ${user.email} not found`,
          HttpStatus.NOT_FOUND,
        );
      }

      // Step 2: Check account status
      if (!existingUser.canLogin()) {
        await this.loginAttemptService.handleLoginFailure({
          username: existingUser.username,
          ip,
          userAgent,
          message: `Account status: ${user.status}`,
        });

        if (user.isLocked && user.lockedUntil) {
          const minutesLeft = Math.ceil(
            (user.lockedUntil.getTime() - Date.now()) / 60000,
          );
          throw new HttpException(
            `Account is locked. Try again in ${minutesLeft} minutes.`,
            HttpStatus.UNAUTHORIZED,
          );
        }

        throw new HttpException(
          `Account is ${user.status.toLowerCase()}. Contact your administrator.`,
          HttpStatus.UNAUTHORIZED,
        );
      }
      // Handle the Google user data
      const result = await this.authService.login(
        existingUser,
        req,
        AuthProvider.GOOGLE,
        res,
      );

      // Redirect to frontend with token
      if (result?.tokens?.accessToken) {
        return res.redirect(
          `${process.env.FRONTEND_URL}/auth/success?token=${result.tokens.accessToken}`,
        );
      }
      return result;
    } catch (error) {
      return res.redirect(
        `${process.env.FRONTEND_URL}/auth/failure?error=${error.message}`,
      );
    }
  }

  // Microsoft OAuth
  @Public()
  @Get('microsoft')
  @UseGuards(MicrosoftAuthGuard)
  async microsoftAuth(@Req() req: FastifyRequest) {
    // Initiates Microsoft OAuth flow
  }

  @Public()
  @Get('microsoft/callback')
  @UseGuards(MicrosoftAuthGuard)
  async microsoftAuthRedirect(
    @Req() req: FastifyRequest,
    @Res() res: FastifyReply,
  ) {
    try {
      const { user } = req;
      const ip = this.getClientIp(req);
      const userAgent = req.headers['user-agent'] || 'unknown';

      // check if user exists
      if (!user) {
        throw new UnauthorizedException('Google authentication failed');
      }
      const existingUser = await this.userService.findAuthUser(user['email']);
      // Find local user
      if (!existingUser) {
        await this.loginAttemptService.handleLoginFailure({
          username: user.email,
          ip,
          userAgent,
          message: `User: ${user.email} not found for Microsoft OAuth`,
        });
        throw new HttpException(
          `User: ${user.email} not found`,
          HttpStatus.NOT_FOUND,
        );
      }

      // Step 2: Check account status
      if (!existingUser.canLogin()) {
        await this.loginAttemptService.handleLoginFailure({
          username: existingUser.username,
          ip,
          userAgent,
          message: `Account status: ${user.status}`,
        });

        if (user.isLocked && user.lockedUntil) {
          const minutesLeft = Math.ceil(
            (user.lockedUntil.getTime() - Date.now()) / 60000,
          );
          throw new HttpException(
            `Account is locked. Try again in ${minutesLeft} minutes.`,
            HttpStatus.UNAUTHORIZED,
          );
        }

        throw new HttpException(
          `Account is ${user.status.toLowerCase()}. Contact your administrator.`,
          HttpStatus.UNAUTHORIZED,
        );
      }
      // Handle the Google user data
      const result = await this.authService.login(
        existingUser,
        req,
        AuthProvider.MICROSOFT,
        res,
      );

      // Redirect to frontend with token
      if (result?.tokens?.accessToken) {
        return res.redirect(
          `${process.env.FRONTEND_URL}/auth/success?token=${result.tokens.accessToken}`,
        );
      }
      return result;
    } catch (error) {
      return res.redirect(
        `${process.env.FRONTEND_URL}/auth/failure?error=${error.message}`,
      );
    }
  }
  /**
   * Send OTP for account activation
   * POST /auth/activate/send-otp
   */
  @Post('activate/send-otp')
  @HttpCode(HttpStatus.OK)
  async sendActivationOTP(
    @Body() dto: SendActivationOTPDto,
    @Req() req: FastifyRequest,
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
    @Req() req: FastifyRequest,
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
    @Req() req: FastifyRequest,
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
  @Public()
  @HttpCode(HttpStatus.OK)
  async sendPasswordResetOTP(
    @Body() dto: SendPasswordResetOTPDto,
    @Req() req: FastifyRequest,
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
    @Req() req: FastifyRequest,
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
    @Req() req: FastifyRequest,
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
   * Verify OTP/TOTP and complete login
   * POST /auth/verify-2fa
   */
  @Post('verify-2fa')
  @Public()
  @HttpCode(HttpStatus.OK)
  async verify2FA(
    @Body() verifyDto: VerifyOtpDto | VerifyTotpDto,
    @Req() req: FastifyRequest,
  ) {
    const ip = this.getClientIp(req);
    const userAgent = req.headers['user-agent'] || 'unknown';

    const user = await this.userService.findById(verifyDto.userId);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Use LoginAttemptService to validate OTP/TOTP and log the successful login
    const completedUser = await this.loginAttemptService.handleLoginSuccess(
      user,
      {
        username: user.email || user.username,
        userId: user.id,
        otp: 'otp' in verifyDto ? verifyDto.otp : undefined,
        totpCode: 'totpCode' in verifyDto ? verifyDto.totpCode : undefined,
        ip,
        userAgent,
        authProvider: user.authProvider,
        status: 'successful',
        message: 'Login via 2FA',
      },
    );

    // Create session tokens consistent with the primary login flow
    const tokens = await this.authService.createSessionTokens(
      completedUser,
      ip,
      userAgent,
    );

    return {
      success: true,
      tokens,
      user: this.sanitizeUser(completedUser),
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
  async logout(@Req() req: any, @Res({ passthrough: true }) res: FastifyReply) {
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
  async refresh(@Req() req: FastifyRequest) {
    const refreshToken =
      req.cookies?.refresh_token || req.headers.authorization?.split(' ')[1];

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token not found');
    }

    try {
      const payload = this.jwtService.verify(refreshToken);
      const tokens = await this.authService.generateTokens(payload.sub);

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
  @Public()
  async generateTotp(@Req() req: any) {
    // Extract Bearer token manually and decode to identify user
    const authHeader =
      (req.headers['authorization'] as string) ||
      (req.headers['Authorization'] as string);

    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedException('Missing authentication token');
    }

    const token = authHeader.split(' ')[1];
    const payload = await this.authService.decodeToken(token);

    if (!payload || !payload.sub) {
      throw new UnauthorizedException('Invalid authentication context');
    }

    const result = await this.totpService.generateTotpSecret(payload.sub);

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
  @Public()
  @HttpCode(HttpStatus.OK)
  async enableTotp(@Body() enableTotpDto: EnableTotpDto, @Req() req: any) {
    // Extract Bearer token manually and decode to identify user
    const authHeader =
      (req.headers['authorization'] as string) ||
      (req.headers['Authorization'] as string);

    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedException('Missing authentication token');
    }

    const token = authHeader.split(' ')[1];
    const payload = await this.authService.decodeToken(token);

    if (!payload || !payload.sub) {
      throw new UnauthorizedException('Invalid authentication context');
    }

    await this.totpService.verifyAndEnableTotp(
      payload.sub,
      enableTotpDto.verificationCode,
    );

    const user = await this.userService.findById(payload.sub);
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
  @Public()
  @HttpCode(HttpStatus.OK)
  async disableTotp(@Body() disableTotpDto: DisableTotpDto, @Req() req: any) {
    // Prefer explicit userId from DTO to avoid depending on JWT when disabling TOTP.
    let user;
    if (disableTotpDto.userId) {
      user = await this.userService.findById(disableTotpDto.userId);
    } else {
      // Fallback: try to use JWT if present (backward compatibility)
      const authHeader =
        (req.headers['authorization'] as string) ||
        (req.headers['Authorization'] as string);

      if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
        throw new UnauthorizedException('Missing authentication token');
      }

      const token = authHeader.split(' ')[1];
      const payload = await this.authService.decodeToken(token);

      if (!payload || !payload.sub) {
        throw new UnauthorizedException('Invalid authentication context');
      }

      user = await this.userService.findById(payload.sub);
    }

    const isPasswordValid = await bcrypt.compare(
      disableTotpDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid password');
    }

    // Disable TOTP for the authenticated user
    await this.totpService.disableTotp(user.id);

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

  private sanitizeUser(user: any) {
    const { password, passwordResetToken, otpCode, totpSecret, ...sanitized } =
      user;
    return sanitized;
  }

  private getClientIp(req: FastifyRequest): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.socket.remoteAddress || 'unknown';
  }
}
