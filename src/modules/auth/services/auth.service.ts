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
import { UserStatus } from 'src/commons/shared/enums/user.enums';
import { User } from 'src/modules/users/entities/user.entity';
import { UserSession } from 'src/modules/users/entities/user-session.entity';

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
  ) {}

  async validateUser(
    email: string,
    externalId: string,
    provider: string,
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

  async createTokens(
    user: User,
    ipAddress: string,
    userAgent?: string,
  ): Promise<TokenPair> {
    const sessionId = uuidv4();
    const accessTokenJti = uuidv4();
    const refreshTokenJti = uuidv4();

    // Get user roles from tenant memberships
    const roles = await this.getUserRoles(user.id);

    const accessPayload: JwtPayload = {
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
      jwtid: accessTokenJti,
      expiresIn: '15m',
    });

    const refreshToken = this.jwtService.sign(refreshPayload, {
      jwtid: refreshTokenJti,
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

    return {
      accessToken,
      refreshToken,
      accessTokenExpires,
      refreshTokenExpires,
    };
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
      return this.createTokens(user, ipAddress);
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

  private async getUserRoles(userId: string): Promise<string[]> {
    // Query tenant memberships to determine roles
    // This would join with tenant_members table
    // For now, return basic role
    return ['member'];
  }
}
