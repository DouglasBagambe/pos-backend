import { ConfigService } from '@nestjs/config';
import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';

@Injectable()
export class WhatsappService {
  private logger = new Logger(WhatsappService.name);
  private readonly url =
    'https://chat.africastalking.com/whatsapp/message/send';
  private to: string[];
  private readonly apiKey: string;
  private readonly username: string;
  private readonly whatsappNumber: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    (this.apiKey = this.configService.get<string>('AFRICASTALKING_API_KEY')),
      (this.whatsappNumber = this.configService.get<string>(
        'AFRICASTALKING_WHATSAPP_NUMBER',
      )),
      (this.username = this.configService.get<string>(
        'AFRICASTALKING_USERNAME',
      )),
      (this.to = this.configService.get<string>('SMS_RECIPIENTS').split(','));
  }

  async sendWhatsapp(message: string) {
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      apiKey: this.apiKey,
    };
    for (const phoneNumber of this.to) {
      const payload = {
        username: this.username,
        waNumber: this.whatsappNumber,
        phoneNumber,
        body: {
          message,
        },
      };
      try {
        // HttpService.post returns an Observable, so convert it to a Promise
        const response$ = this.httpService.post(this.url, payload, { headers });
        const response = await lastValueFrom(response$);
        this.logger.log(`whatsapp messages sent, status ${response.status}`);
        console.log(JSON.stringify(response.data, null, 2));
        return response.data;
      } catch (error) {
        console.error(
          `Error sending WhatsApp message to ${phoneNumber}:`,
          error.message,
        );
        continue;
      }
    }
  }
}
