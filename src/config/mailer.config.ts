import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { MailerOptions } from '@nestjs-modules/mailer';

export const mailerConfig = (config: ConfigService): MailerOptions => ({
  transport: {
    host: config.get<string>('SMTP_HOST', 'localhost'),
    port: config.get<number>('SMTP_PORT', 25),
    secure: false,
    auth: {
      user: config.get<string>('SMTP_USERNAME', ''),
      pass: config.get<string>('SMTP_PASSWORD', ''),
    },
  },
  defaults: {
    from: {
      name: 'BPOS System',
      address: config.get<string>('SMTP_SENDER_ADDRESS', ''),
    },
  },
  preview: {
    dir: join(__dirname, '..', '..', 'templates'),
    open: false // config.get<boolean>('SMTP_PREVIEW_EMAIL', false),
  },
  template: {
    dir: join(__dirname, '..', '..', 'templates'),

    adapter: new HandlebarsAdapter({
      eq: (a: any, b: any) => a === b,
      ne: (a: any, b: any) => a !== b,
    }),
    options: { strict: true },
  },
  options: {
    partials: {
      dir: join(__dirname, '..', '..', 'templates/layouts'),
      inlineCssEnabled: true,
      layoutsDir: join(__dirname, '..', '..', 'templates', 'layouts'),
      defaultLayout: 'base',
      options: {
        strict: true,
      },
    },
  },
});
