import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';

@Injectable()
export class SmsService {
  private logger = new Logger(SmsService.name);
  private readonly url =
    'https://api.africastalking.com/version1/messaging/bulk';
  private to: string[];
  private readonly apiKey: string;
  private readonly username: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    (this.apiKey = this.configService.get<string>('AFRICASTALKING_API_KEY')),
      (this.username = this.configService.get<string>(
        'AFRICASTALKING_USERNAME',
      )),
      (this.to = this.configService.get<string>('SMS_RECIPIENTS')?.split(','));
  }

  async sendSms(message: string) {
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      apiKey: this.apiKey,
    };

    const payload = {
      username: this.username,
      message: message,
      // senderId: 'POSTBANK',
      phoneNumbers: this.to,
    };
    try {
      // await this.africasTalking.SMS.send({
      //   message,
      //   to: this.to,
      //   // from: 'POSTBANK',
      // });
      // HttpService.post returns an Observable, so convert it to a Promise
      const response$ = this.httpService.post(this.url, payload, { headers });
      const response = await lastValueFrom(response$);
      this.logger.log(`Bulk SMS sent, status ${response.status}`);
      console.log(JSON.stringify(response.data, null, 2));
      return response.data;
    } catch (error) {
      console.error('Error sending SMS:', error.message);
    }
  }
}
