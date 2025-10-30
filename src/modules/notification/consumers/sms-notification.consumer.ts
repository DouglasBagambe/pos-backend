import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Processor('sms-queue')
export class SMSNotificationConsumer extends WorkerHost {
  private readonly logger = new Logger(SMSNotificationConsumer.name);
  private readonly NODE_ENV: string;
  private readonly MTN_SMS_USERNAME: string;
  private readonly MTN_SMS_PASSWORD: string;
  private readonly MTN_SMS_BASE_URL: string;
  private readonly MTN_SMS_SENDER_ID: string;
  private readonly AFRICASTALKING_API_KEY: string;
  private readonly SMS_USERNAME: string;

  constructor(
    private configService: ConfigService,
    private httpService: HttpService,
  ) {
    super();
    this.NODE_ENV = this.configService.get<string>('NODE_ENV');
    this.MTN_SMS_USERNAME = this.configService.get<string>('MTN_SMS_USERNAME');
    this.MTN_SMS_PASSWORD = this.configService.get<string>('MTN_SMS_PASSWORD');
    this.MTN_SMS_BASE_URL = this.configService.get<string>('MTN_SMS_BASE_URL');
    this.MTN_SMS_SENDER_ID = this.configService.get<string>('MTN_SMS_SENDER_ID');
    this.AFRICASTALKING_API_KEY = this.configService.get<string>('AFRICASTALKING_API_KEY');
    this.SMS_USERNAME = this.configService.get<string>('SMS_USERNAME');
  }

  async process(job: Job<any, any, string>): Promise<any> {
    try {
      this.logger.log(`Processing job: ${job.name}`);
      const { to, message } = job.data;

      if (!to || !message) {
        throw new Error('Invalid SMS payload');
      }

      if (this.NODE_ENV === 'production') {
        await this.sendProdSMS(to, message);
      } else {
        await this.sendDevSMS(to, message);
      }

      this.logger.log(`SMS successfully sent to ${to}`);
    } catch (error) {
      this.logger.error(`Error processing SMS job: ${job.name}`, error);
    }
  }

  private async sendProdSMS(to: string, message: string): Promise<void> {
    const encodedMessage = encodeURIComponent(message);
    const smsUrl = `${this.MTN_SMS_BASE_URL}?username=${this.MTN_SMS_USERNAME}&password=${this.MTN_SMS_PASSWORD}&to=${to}&from=${this.MTN_SMS_SENDER_ID}&text=${encodedMessage}`;

    try {
      await firstValueFrom(this.httpService.get(smsUrl));
      this.logger.log(`SMS sent successfully via MTN SMS Gateway to ${to}`);
    } catch (error) {
      this.logger.error(`Failed to send SMS via MTN: ${error.message}`);
      throw new Error(`Failed to send SMS: ${error.message}`);
    }
  }

  private async sendDevSMS(to: string, message: string): Promise<void> {
    const options = {
      apiKey: this.AFRICASTALKING_API_KEY,
      username: this.SMS_USERNAME,
    };

    try {
      const africastalking = require('africastalking')(options);
      const sms = africastalking.SMS;
      await sms.send({ to, message });
      this.logger.log(`SMS sent successfully via Africa's Talking to ${to}`);
    } catch (error) {
      this.logger.error(`Failed to send SMS via Africa's Talking: ${error.message}`);
      throw new Error(error.message);
    }
  }
}
