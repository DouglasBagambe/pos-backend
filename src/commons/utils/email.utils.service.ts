import { Logger, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import * as handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;
  private configService: ConfigService = new ConfigService();
  constructor() {
    const isProduction =
      this.configService.get<string>('EMAIL_NODE_ENV') === 'production';

    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>(
        isProduction ? 'EMAIL_HOST' : 'TEST_EMAIL_HOST',
      ),
      port: this.configService.get<number>(
        isProduction ? 'EMAIL_PORT' : 'TEST_EMAIL_PORT',
      ),
      secure: false,
      auth: {
        user: this.configService.get<string>(
          isProduction ? 'EMAIL_USER' : 'TEST_EMAIL_USER',
        ),
        pass: this.configService.get<string>(
          isProduction ? 'SMTP2GO_PASSWORD' : 'TEST_EMAIL_PASSWORD',
        ),
      },
      logger: true,
    });
  }

  async sendEmail(payload: {
    recipients: string[];
    subject: string;
    body: any;
    template?: string;
    attachments?: any;
    cc?: string[];
  }): Promise<void> {
    const { recipients, subject, body, template, attachments, cc } = payload;
    this.logger.log(`Sending email to ${recipients}`);

    try {
      let compiledTemplate = '';
      if (template) {
        const templatePath = path.join(
          __dirname,
          `src/utils/templates/${template}.handlebars`,
        );
        this.logger.log(`Template path: ${templatePath}`);
        const source = fs.readFileSync(templatePath, 'utf8');
        compiledTemplate = handlebars.compile(source)(body);
      }

      const mailOptions = {
        from:
          this.configService.get<string>('EMAIL_FROM') || 'no_reply@mtn.com',
        to: recipients,
        cc: cc,
        bcc: [],
        subject,
        html: compiledTemplate || '',
        text: body || '',
        attachments: [
          {
            filename: 'biiteek-logo.png',
            path: 'src/data/mtn-logo.png',
            cid: 'biiteek-logo',
          },
          ...attachments,
        ],
      };

      await this.transporter.sendMail(mailOptions);
      this.logger.log(`Email successfully delivered to ${recipients}`);
    } catch (error) {
      this.logger.error(`Error sending email: ${error.message}`, error.stack);
    }
  }
}
