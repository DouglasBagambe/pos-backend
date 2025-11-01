import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from 'src/redis/redis.service';
import { OtpMethod } from 'src/commons/shared/enums/user.enums';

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
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly OTP_EXPIRY_SECONDS = 600; // 10 minutes
  private readonly TEMP_TOKEN_EXPIRY_SECONDS = 900; // 15 minutes

  constructor(private readonly redisService: RedisService) {}

  async generateAndSendOtp(
    contact: string,
    otpMethod: OtpMethod,
  ): Promise<{ code: string; expiresIn: number }> {
    const code = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit code
    const expiresAt = new Date(Date.now() + this.OTP_EXPIRY_SECONDS * 1000);

    const otpRecord: OTPRecord = {
      code,
      expiresAt,
      attempts: 0,
      contact,
      contactType: otpMethod,
    };

    await this.storeOTP(contact, otpRecord);
    this.logger.debug(`OTP generated for ${contact}: ${code}`);

    return { code, expiresIn: this.OTP_EXPIRY_SECONDS };
  }

  async storeOTP(key: string, otpRecord: OTPRecord): Promise<void> {
    const stored = await this.redisService.set(
      `otp:${key}`,
      otpRecord,
      this.OTP_EXPIRY_SECONDS,
    );
    this.logger.debug(`OTP stored for key: ${key}`);
    return stored;
  }

  async getOTP(key: string): Promise<OTPRecord | null> {
    const otpRecord = await this.redisService.get<OTPRecord>(`otp:${key}`);
    if (!otpRecord) return null;
    otpRecord.expiresAt = new Date(otpRecord.expiresAt);
    return otpRecord;
  }

  async incrementOTPAttempts(key: string): Promise<void> {
    const otpRecord = await this.getOTP(key);
    if (!otpRecord) return;
    otpRecord.attempts++;
    await this.storeOTP(key, otpRecord);
  }

  async deleteOTP(key: string): Promise<void> {
    await this.redisService.del(`otp:${key}`);
    this.logger.debug(`OTP deleted for key: ${key}`);
  }

  async storeTempToken(token: string, tokenData: TempToken): Promise<void> {
    await this.redisService.set(
      `token:${token}`,
      tokenData,
      this.TEMP_TOKEN_EXPIRY_SECONDS,
    );
    this.logger.debug(`Temp token stored: ${token}`);
  }

  async getTempToken(token: string): Promise<TempToken | null> {
    const tokenData = await this.redisService.get<TempToken>(`token:${token}`);
    if (!tokenData) return null;
    tokenData.expiresAt = new Date(tokenData.expiresAt);
    return tokenData;
  }

  async deleteTempToken(token: string): Promise<void> {
    await this.redisService.del(`token:${token}`);
    this.logger.debug(`Temp token deleted: ${token}`);
  }

  async isOTPValid(key: string): Promise<boolean> {
    const otpRecord = await this.getOTP(key);
    if (!otpRecord) return false;
    return otpRecord.expiresAt > new Date();
  }

  async verifyOtp(userId: string, code: string): Promise<boolean> {
    const otpRecord = await this.getOTP(userId);
    if (!otpRecord) return false;

    if (otpRecord.expiresAt < new Date()) {
      await this.deleteOTP(userId);
      return false;
    }

    if (otpRecord.attempts >= 5) {
      await this.deleteOTP(userId);
      return false;
    }

    if (otpRecord.code === code) {
      await this.deleteOTP(userId);
      return true;
    } else {
      await this.incrementOTPAttempts(userId);
      return false;
    }
  }

  async isTempTokenValid(token: string): Promise<boolean> {
    const tokenData = await this.getTempToken(token);
    if (!tokenData) return false;
    return tokenData.expiresAt > new Date();
  }

  async getAllOTPKeys(): Promise<string[]> {
    return this.redisService.keys('otp:*');
  }

  async cleanupExpired(): Promise<{
    otpsDeleted: number;
    tokensDeleted: number;
  }> {
    this.logger.debug('Redis handles automatic cleanup via TTL');
    return { otpsDeleted: 0, tokensDeleted: 0 };
  }
}
