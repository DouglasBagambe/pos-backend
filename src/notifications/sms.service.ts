import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly senderId: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.baseUrl = this.configService.get<string>('MTN_SMS_BASE_URL');
    this.username = this.configService.get<string>('MTN_SMS_USERNAME');
    this.password = this.configService.get<string>('MTN_SMS_PASSWORD');
    this.senderId = this.configService.get<string>('MTN_SMS_SENDER_ID');
  }

  /**
   * Constructs the SMS URL for sending a message.
   */
  private constructSmsUrl(to: string, message: string): string {
    const encodedText = encodeURIComponent(message);
    return `${this.baseUrl}?username=${this.username}&password=${this.password}&to=${to}&from=${this.senderId}&text=${encodedText}`;
  }

  /**
   * Sends an SMS message through MTN gateway using HttpService.
   */
  private async sendSMS(to: string, message: string): Promise<void> {
    try {
      const smsUrl = this.constructSmsUrl(to, message);
      this.logger.log(`Sending SMS to ${to} via MTN Gateway...`);

      const response$ = this.httpService.get(smsUrl);
      await lastValueFrom(response$);

      this.logger.log(`SMS sent successfully to ${to}`);
    } catch (error) {
      const errorMsg =
        error?.message || error?.response?.data || 'Unknown error';
      this.logger.error(`Failed to send SMS to ${to}: ${errorMsg}`);
      throw new Error(`Failed to send SMS: ${errorMsg}`);
    }
  }

  /**
   * Sends OTP SMS message.
   */
  async sendOtpSms(phoneNumber: string, otp: string): Promise<void> {
    const message = `Your SecureVault verification code is: ${otp}. Valid for 10 minutes.`;
    await this.sendSMS(phoneNumber, message);
  }

  /**
   * Sends a security alert for unusual login location.
   */
  async sendUnusualLocationSms(
    phoneNumber: string,
    location: string,
  ): Promise<void> {
    const message = `SecureVault Security Alert: Login detected from ${location}. If this wasn't you, secure your account immediately.`;
    await this.sendSMS(phoneNumber, message);
  }

  // Add these methods to your existing SmsService class

  /**
   * Send activation OTP via SMS
   */
  async sendActivationOtp(phoneNumber: string, otpCode: string): Promise<void> {
    const message = `SecureVault: Your account activation code is ${otpCode}. Valid for 10 minutes. Do not share this code with anyone.`;

    await this.sendSMS(phoneNumber, message);

    this.logger.log(`Activation OTP SMS sent to ${phoneNumber}`);
  }

  /**
   * Send password reset OTP via SMS
   */
  async sendPasswordResetOtp(
    phoneNumber: string,
    otpCode: string,
  ): Promise<void> {
    const message = `SecureVault: Your password reset code is ${otpCode}. Valid for 10 minutes. If you didn't request this, ignore this message.`;

    await this.sendSMS(phoneNumber, message);

    this.logger.log(`Password reset OTP SMS sent to ${phoneNumber}`);
  }

  /**
   * Send welcome SMS after activation
   */
  async sendWelcomeSms(phoneNumber: string, firstName: string): Promise<void> {
    const message = `Welcome to SecureVault, ${firstName}! Your account is now active. Sign in at ${process.env.FRONTEND_URL || 'securevault.com'} to get started.`;

    await this.sendSMS(phoneNumber, message);

    this.logger.log(`Welcome SMS sent to ${phoneNumber}`);
  }

  /**
   * Send password reset confirmation SMS
   */
  async sendPasswordResetConfirmationSms(phoneNumber: string): Promise<void> {
    const message = `SecureVault: Your password has been successfully reset. If you didn't make this change, contact your administrator immediately.`;

    await this.sendSMS(phoneNumber, message);

    this.logger.log(`Password reset confirmation SMS sent to ${phoneNumber}`);
  }

  /**
   * Send password expiration reminder SMS
   */
  async sendPasswordExpiryReminder(
    phoneNumber: string,
    daysLeft: number,
  ): Promise<void> {
    const message = `SecureVault: Your password will expire in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}. Please reset it soon to maintain access to your account.`;

    await this.sendSMS(phoneNumber, message);

    this.logger.log(`Password expiry reminder SMS sent to ${phoneNumber}`);
  }
}
