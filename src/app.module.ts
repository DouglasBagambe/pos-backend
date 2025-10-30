/* eslint-disable prettier/prettier */
import { MailerModule } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { Module, Res } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { BullModule } from '@nestjs/bullmq';
import { UsersModule } from './modules/users/users.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth/auth.module';
// Configs
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from '@nestjs/config';
//Services
import { WebsocketModule } from './websocket/websocket.module';
import { SeederModule } from './seeding/seeder.module';
import { NotificationModule } from './modules/notification/notification.module';
import { ScheduleModule } from '@nestjs/schedule';
import { CacheModule } from '@nestjs/cache-manager';
// import { ThrottlerModule } from '@nestjs/throttler';
import { HealthModule } from './health/health.module';
import { join } from 'path';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtAuthGuard } from './commons/guards/jwt.guard';
import { HttpLoggingInterceptor } from './commons/interceptors/http.interceptor';
import { TransformInterceptor } from './commons/interceptors/transform.interceptor';
import { AuditInterceptor } from './commons/interceptors/audit.interceptor';
import { TokenRefreshInterceptor } from './commons/interceptors/refresh-token.interceptor';
import { ResponseInterceptor } from './commons/interceptors/response.interceptor';
import { AuditModule } from './modules/audit/audit.module';

// notifications

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AuthModule,

    ScheduleModule.forRoot({
      cronJobs: true,
      intervals: true,
      timeouts: true,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: +configService.get<string>('DB_PORT'),
        username: configService.get<string>('DB_USER'),
        password: configService.get<string>('DB_PASS'),
        database: configService.get<string>('DB_NAME'),
        entities: ['dist/**/*.entity{.ts,.js}'],
        synchronize: true,
        logging: configService.get<boolean>('DB_LOGGING', false),
      }),
      inject: [ConfigService],
    }),

    MailerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        transport: {
          host: cfg.get('SMTP_HOST'),
          port: parseInt(cfg.get('SMTP_PORT') || '587', 10),
          secure: false,
          auth: {
            user: cfg.get('SMTP_USERNAME'),
            pass: cfg.get('SMTP_PASSWORD'),
          },
        },
        defaults: {
          from: {
            name: 'BPOS',
            address: cfg.get('SENDER_ADDRESS'),
          },
        },
        template: {
          dir: join(__dirname, 'templates'),
          adapter: new HandlebarsAdapter(),
          options: { strict: true },
        },
        attachments: [
          {
            filename: 'biiteek-logo.png',
            path: join(__dirname, 'data', 'biiteek-logo.png'),
            cid: 'biiteek-logo',
          },
        ],
      }),
    }),
    BullModule.forRootAsync({
      useFactory: async () => ({
        connection: {
          host: 'localhost',
          port: 6379,
        },
      }),
    }),
    HttpModule.registerAsync({
      global: true,
      useFactory: async () => ({
        timeout: 5000,
        maxRedirects: 5,
      }),
    }),

    // Caching for reports (optional but recommended)
    CacheModule.register({
      isGlobal: true,
      ttl: 300,
    }),

    // Rate limiting for API endpoints
    // ThrottlerModule.forRoot({
    //   throttlers: [
    //     {
    //       ttl: 60000,
    //       limit: 1000,
    //     },
    //   ],
    // }),

    // Scheduling for automated reports
    ScheduleModule.forRoot(),
    AuditModule,
    UsersModule,
    SeederModule,
    WebsocketModule,
    NotificationModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: HttpLoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TokenRefreshInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
  ],
})
export class AppModule {}
