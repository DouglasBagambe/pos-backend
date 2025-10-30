import { Injectable } from '@nestjs/common';
import AfricasTalking from 'africastalking';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';

@Injectable()
export class SmsService {
  private africasTalking: any;
  private readonly logger = new Logger(SmsService.name);
  private configService: ConfigService = new ConfigService();
  constructor() {
    const options = {
      apiKey: this.configService.get<string>('SMS_API_KEY'),
      username: this.configService.get<string>('SMS_USERNAME'),
    };
    this.africasTalking = AfricasTalking(options).SMS;
  }

  async sendSMS(telephone: string, message: string): Promise<{ code: string; status: string }> {
    if (!telephone || !message) {
      throw new Error('Invalid payload');
    }

    try {
      const data = await this.africasTalking.send({
        to: telephone,
        message,
      });

      const code = data.SMSMessageData.Recipients[0].statusCode;
      const status = data.SMSMessageData.Recipients[0].status;

      return { code, status };
    } catch (err) {
      this.logger.error(`SMS not sent: ${err.message}`);
      throw new Error(err.message);
    }
  }
}
