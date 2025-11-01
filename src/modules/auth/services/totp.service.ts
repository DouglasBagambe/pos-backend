import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';
import { User } from 'src/modules/users/entities/user.entity';
import { UserService } from 'src/modules/users/services/users.service';

@Injectable()
export class TotpService {
  private readonly logger = new Logger(TotpService.name);

  constructor(private readonly userService: UserService) {}

  async generateTotpSecret(userId: string): Promise<{
    secret: string;
    qrCode: string;
    backupCodes: string[];
  }> {
    const user = await this.userService.findById(userId);

    if (!user) {
      throw new BadRequestException('User not found');
    }

    // Generate new TOTP secret
    const secret = speakeasy.generateSecret({
      name: `SecureVault (${user.email})`,
      issuer: 'SecureVault',
      length: 32,
    });

    // Generate QR code for authenticator apps
    const qrCode = await QRCode.toDataURL(secret.otpauth_url!);

    // Generate 10 random backup codes
    const backupCodes = this.generateBackupCodes();

    // Store secret and backup codes (not yet enabled)
    const secretBuffer = Buffer.from(secret.base32, 'utf-8');
    user.totpSecret = secretBuffer;
    user.totpEnabled = false;
    user.totpVerified = false;
    user.metadata = {
      ...user.metadata,
      backupCodes: backupCodes.map((code) => ({
        code,
        used: false,
      })),
    };

    await this.userService.saveUpdatedUser(user);

    this.logger.log(`TOTP secret generated for user ${user.email}`);

    return {
      secret: secret.base32,
      qrCode,
      backupCodes,
    };
  }

  async verifyAndEnableTotp(userId: string, token: string): Promise<boolean> {
    const user = await this.userService.findById(userId);

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (!user.totpSecret) {
      throw new BadRequestException(
        'TOTP secret not found. Please generate a new one.',
      );
    }

    const secret = user.totpSecret.toString('utf-8');

    const isValid = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2, // allow ±2 time steps
    });

    if (!isValid) {
      throw new BadRequestException('Invalid TOTP code');
    }

    user.totpEnabled = true;
    user.totpVerified = true;

    await this.userService.saveUpdatedUser(user);

    this.logger.log(`TOTP enabled for user ${user.email}`);
    return true;
  }

  async verifyTotp(userId: string, token: string): Promise<boolean> {
    const user = await this.userService.findById(userId);

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (!user.totpEnabled || !user.totpSecret) {
      throw new BadRequestException('TOTP is not enabled for this user');
    }

    const secret = user.totpSecret.toString('utf-8');

    // Try validating against live TOTP first
    const isValid = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2,
    });

    if (isValid) {
      return true;
    }

    // If not valid, check backup codes
    return this.verifyBackupCode(user, token);
  }

  async disableTotp(userId: string): Promise<void> {
    const user = await this.userService.findById(userId);

    user.totpEnabled = false;
    user.totpVerified = false;
    user.totpSecret = null;

    await this.userService.saveUpdatedUser(user);

    this.logger.log(`TOTP disabled for user ${user.email}`);
  }

  private generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    for (let i = 0; i < count; i++) {
      const code = Array.from(
        { length: 8 },
        () => chars[Math.floor(Math.random() * chars.length)],
      ).join('');
      codes.push(code);
    }
    return codes;
  }

  private async verifyBackupCode(user: User, code: string): Promise<boolean> {
    if (!user.metadata?.backupCodes) {
      return false;
    }

    const backupCodes = user.metadata.backupCodes as Array<{
      code: string;
      used: boolean;
    }>;

    const backupCode = backupCodes.find(
      (bc) => bc.code === code.toUpperCase() && !bc.used,
    );

    if (!backupCode) {
      return false;
    }

    backupCode.used = true;
    user.metadata.backupCodes = backupCodes;

    await this.userService.saveUpdatedUser(user);

    this.logger.log(`Backup code used for user ${user.id}`);
    return true;
  }
}
