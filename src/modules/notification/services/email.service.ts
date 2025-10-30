import * as nodemailer from 'nodemailer';
import axios from 'axios';
import { ConfigService } from '@nestjs/config';
import { Injectable, Logger } from '@nestjs/common';
import { join } from 'path';

@Injectable()
export class EmailService {
  private logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;
  private readonly to: string[];
  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST'),
      port: this.configService.get<number>('SMTP_PORT'),
      // secure: false,
      auth: {
        user: configService.get<string>('SMTP_USERNAME'),
        pass: configService.get<string>('SMTP_PASSWORD'),
      },
    });
    this.to = this.configService.get<string>('EMAIL_GROUP').split(',');
  }

  async sendSMTPEmail(message: string, subject: string) {
    try {
      const response = await this.transporter.sendMail({
        from: this.configService.get<string>('SENDER_ADDRESS'),
        to: this.to,
        subject,
        html: message,
        attachments: [
          {
            filename: 'biiteek-logo.png',
            path: 'src/data/biiteek-logo.png',
            cid: 'biiteek-logo',
          },
        ],
      });
      this.logger.debug(response);
    } catch (err) {
      this.logger.error(err.message);
    }
  }

  async sendOpenSMTPEmail(options: {
    from?: {
      name: string;
      address: string;
    };
    to: string;
    subject: string;
    html: string;
    attachments?: { filename: string; path: string; cid?: string }[];
  }) {
    try {
      options.attachments = [
        {
          filename: 'biiteek-logo.png',
          path: join(__dirname, '../../../data/biiteek-logo.png'),
          cid: 'biiteek-logo',
        },
      ];
      options.from = {
        name: 'Post Bank Uganda - Wendi Agent Comission Validation tool',
        address: this.configService.get<string>(
          'FROM_EMAIL',
          'noreply@postbank.co.ug',
        ),
      };

      const response = await this.transporter.sendMail(options);
      return response.messageId;
    } catch (err) {
      this.logger.error(err.message);
    }
  }

  async sendEmail({
    subject,
    body,
    recipients,
    isHtml = false,
    cc = [],
    bcc = [],
    attachments = [],
  }): Promise<void> {
    const url = 'https://api.smtp2go.com/v3/email/send';
    const apiKey = this.configService.get<string>('SMTP2GO_API_KEY');
    const senderEmail = this.configService.get<string>('SMTP2GO_SENDER_EMAIL');

    const payload: any = {
      sender: senderEmail,
      to: recipients,
      subject,
      cc,
      bcc,
      attachments,
    };

    if (isHtml) {
      payload.html_body = body;
    } else {
      payload.text_body = body;
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Smtp2go-Api-Key': apiKey,
      accept: 'application/json',
    };

    try {
      console.log(
        `Sending email request. URL: ${url}, Headers: ${JSON.stringify(headers)}, Payload: ${JSON.stringify(payload)}`,
      );

      const response = await axios.post(url, payload, { headers });

      if (response.status === 200) {
        const responseData = response.data;
        const succeeded = responseData.data?.succeeded || 0;

        if (succeeded > 0) {
          console.log(`${succeeded} email(s) sent successfully`);
          // Handle success logic here
        } else {
          console.error(
            `Failed to send email. Details: ${responseData.failures || 'Unknown error'}`,
          );
        }
      } else {
        console.error(
          `Failed to send email: ${response.status} - ${response.statusText}`,
        );
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error(
          `RequestException: Failed to send email - ${error.message}`,
        );
      } else {
        console.error(`Exception: Failed to send email - ${error.message}`);
      }
    }
  }
}
