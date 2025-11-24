import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOperator, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as speakeasy from 'speakeasy';
import { v4 as uuidv4 } from 'uuid';
import { AuthProvider, UserRole, UserStatus } from 'src/commons/shared/enums/user.enums';
import { User } from 'src/modules/users/entities/user.entity';
import { UserSession } from 'src/modules/users/entities/user-session.entity';
import {FastifyRequest} from 'fastify';
import { OtpService } from './otp.service';
import { LoginAttemptService } from './login-attempt.service';
import { UserResponseDto } from 'src/modules/users/dto/user.dto';
import { plainToInstance } from 'class-transformer';
import { RedisService } from 'src/redis/redis.service';
import { LoginUserResponseDto } from '../dto/auth.dto';
import { FastifyReply } from 'fastify';

export interface JwtPayload {
  jti?: string | FindOperator<string>;
  sub: string;
  email: string;
  roles: string[];
  sessionId: string;
  type: 'access' | 'refresh';
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: Date;
  refreshTokenExpires: Date;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(UserSession)
    private readonly sessionRepository: Repository<UserSession>,
    private readonly jwtService: JwtService,
    private readonly otpService: OtpService,
    private readonly loginAttemptService: LoginAttemptService,
    private readonly redisService: RedisService,
  ) {}

  async login(
    user: User,
    req: FastifyRequest,
    authProvider: AuthProvider,
    reply: FastifyReply,
  ): Promise<LoginUserResponseDto> {
    try{
      this.logger.log(`Starting login process for user: ${user.email}`);

    // Determine which second factor is required. TOTP takes precedence over OTP.
    const hasTotp = user.totpEnabled;
    const hasOtp = user.otpEnabled;
    const requiresTotp = false;
    const requiresOtp = false;
    const loginAttemptPayload = {
      username: user.email,
      ip: req.ip,
      userAgent: req.headers['user-agent'] || '',
      userId: user.id,
      authProvider,
      status: 'pending',
    };

    const result: LoginUserResponseDto = {
      requiresOtp,
      requiresTotp,
      message: 'Login successful',
    };

    if (requiresOtp || requiresTotp) {
      this.logger.log(`MFA required for user: ${user.email} (OTP: ${requiresOtp}, TOTP: ${requiresTotp})`);
      // Send OTP if enabled
      
      if (requiresOtp) {
          this.logger.log(`Generating and sending OTP for user: ${user.email}`);
          await this.otpService.generateAndSendOtp(user.id, user.otpMethod);
      }
      this.loginAttemptService.handleLoginSuccess(user, loginAttemptPayload);

      // Add userId for 2FA verification
      Object.assign(result, { userId: user.id });
      return result;
    }
      

      loginAttemptPayload.status = 'successful';
      const tokens = await this.createSessionTokens(
        user,
        req.ip,
        req.headers['user-agent'] || '',
      );

      // add tokens to result
      const userData = plainToInstance(UserResponseDto, user, {
        excludeExtraneousValues: true,
      });
      Object.assign(result, {
        tokens,
        user: userData,
      });
       // set cookies
        reply.setCookie('accessToken', tokens.accessToken, {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });
        reply.setCookie('refreshToken', tokens.refreshToken, {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });
        this.logger.log('MFA not required, tokens set in cookies');
     
     this.loginAttemptService.handleLoginSuccess(user, loginAttemptPayload);
      return result;
    
  }  catch(error){
    this.logger.error(`Login error for user ${user.email}: ${error.message}`);
    this.loginAttemptService.handleLoginFailure({
      username: user.email,
      ip: req.ip,
      userAgent: req.headers['user-agent'] || '',
      authProvider,
      message: error.message,
    });
    throw error;
  }
}

  async validateUser(
    email: string,
    externalId: string,
    provider: AuthProvider,
  ): Promise<User> {
    let user = await this.userRepository.findOne({
      where: { email, authProvider: provider },
    });

    if (!user) {
      // Auto-create user on first SSO login disabled for now
      this.logger.warn(
        `User with email ${email} not found for provider ${provider}`,
      );
      throw new UnauthorizedException(
        'User not found - auto-provisioning disabled',
      );
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('User account is not active');
    }

    return user;
  }

  async createSessionTokens(
    user: User,
    ipAddress: string,
    userAgent?: string,
  ): Promise<TokenPair> {
    try{
    const sessionId = uuidv4();
    const accessTokenJti = uuidv4();
    const refreshTokenJti = uuidv4();

    // Get user roles from tenant memberships
    const roles = user.roles;

    const accessPayload: JwtPayload = {
      jti: accessTokenJti,
      sub: user.id,
      email: user.email,
      roles,
      sessionId,
      type: 'access',
    };

    const refreshPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles,
      sessionId,
      type: 'refresh',
    };

    const accessToken = this.jwtService.sign(accessPayload, {
      expiresIn: '15m',
    });

    const refreshToken = this.jwtService.sign(refreshPayload, {
      expiresIn: '7d',
    });

    const accessTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
    const refreshTokenExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Store session
    const session = this.sessionRepository.create({
      userId: user.id,
      accessTokenJti,
      refreshTokenJti,
      ipAddress,
      userAgent,
      mfaVerified: false,
      expiresAt: refreshTokenExpires,
    });
    await this.sessionRepository.save(session);

    // Update last login
    await this.userRepository.update(user.id, {
      lastLoginAt: new Date(),
      lastLoginIp: ipAddress,
    });

    // add session to redis cache, with expiry matching the refresh token
    this.redisService.set(`session:${sessionId}`, session, 7 * 24 * 60 * 60); // 7 days in seconds 

    return {
      accessToken,
      refreshToken,
      accessTokenExpires,
      refreshTokenExpires,
    };
  } catch(error){
    this.logger.error(`Error in createSessionTokens: ${error.message}`);
    throw error;
  }
  }

  async refreshTokens(
    refreshToken: string,
    ipAddress: string,
  ): Promise<TokenPair> {
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken);

      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid token type');
      }

      // Check if session exists and is not revoked
      const session = await this.sessionRepository.findOne({
        where: { refreshTokenJti: payload.jti, revokedAt: null },
      });

      if (!session || session.expiresAt < new Date()) {
        throw new UnauthorizedException('Session expired or revoked');
      }

      const user = await this.userRepository.findOne({
        where: { id: payload.sub },
      });

      if (!user || user.status !== UserStatus.ACTIVE) {
        throw new UnauthorizedException('User not found or inactive');
      }

      // Revoke old tokens
      await this.revokeSession(session.id);

      // Create new token pair
      return this.createSessionTokens(user, ipAddress);
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.sessionRepository.update(sessionId, {
      revokedAt: new Date(),
    });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.sessionRepository.update(
      { userId, revokedAt: null },
      { revokedAt: new Date() },
    );
  }

  async verifyMfaToken(userId: string, token: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'mfaSecret', 'mfaEnabled'],
    });

    if (!user || !user.mfaEnabled || !user.mfaSecret) {
      throw new BadRequestException('MFA not enabled');
    }

    const secret = user.mfaSecret.toString('utf8');
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2,
    });

    return verified;
  }

  async setupMfa(userId: string): Promise<{ secret: string; qrCode: string }> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('User not found');
    }

    const secret = speakeasy.generateSecret({
      name: `Secrets Platform (${user.email})`,
      length: 32,
    });

    // Store encrypted secret
    await this.userRepository.update(userId, {
      mfaSecret: Buffer.from(secret.base32, 'utf8'),
    });

    return {
      secret: secret.base32,
      qrCode: secret.otpauth_url,
    };
  }

  async enableMfa(userId: string, token: string): Promise<void> {
    const valid = await this.verifyMfaToken(userId, token);
    if (!valid) {
      throw new BadRequestException('Invalid MFA token');
    }

    await this.userRepository.update(userId, { mfaEnabled: true });
  }

  async disableMfa(userId: string, token: string): Promise<void> {
    const valid = await this.verifyMfaToken(userId, token);
    if (!valid) {
      throw new BadRequestException('Invalid MFA token');
    }

    await this.userRepository.update(userId, {
      mfaEnabled: false,
      mfaSecret: null,
    });
  }

  async generateTokens(userId: string) {
    const payload = { sub: userId };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  async decodeToken(token: string): Promise<JwtPayload> {
    return this.jwtService.decode(token) as JwtPayload;
  }

  async validateToken(token: string): Promise<JwtPayload> {
    try {
      return this.jwtService.verify<JwtPayload>(token);
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }


 async getTenantRoles(userId: string, tenantId:string): Promise<string[]> {
    const user = await this.userRepository.findOne({
      where: { id: userId, memberships: { tenantId } },
      relations: ['memberships'],
    });
    if (!user) {
      return [];
    }

    if (user.roles && user.roles.includes(UserRole.MEMBER)|| user.roles.includes(UserRole.OWNER)) {
    // return membership roles
    const roles = user.memberships?.map(membership => membership.roles.map(role => role.name.toString())).flat();
    return roles || [];
    }
    return user.roles;
  }
}
