/* eslint-disable prettier/prettier */
import { MailerModule } from "@nestjs-modules/mailer";
import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { BullModule } from "@nestjs/bullmq";
import { UsersModule } from "./modules/users/users.module";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthModule } from "./modules/auth/auth.module";
// Configs
import { ConfigModule } from "@nestjs/config";
import { ConfigService } from "@nestjs/config";
//Services
import { WebsocketModule } from "./websocket/websocket.module";
import { SeederModule } from "./seeding/seeder.module";
import { ScheduleModule } from "@nestjs/schedule";
import { CacheModule } from "@nestjs/cache-manager";
// import { ThrottlerModule } from '@nestjs/throttler';
import { HealthModule } from "./health/health.module";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { HttpLoggingInterceptor } from "./commons/interceptors/http.interceptor";
import { TransformInterceptor } from "./commons/interceptors/transform.interceptor";
import { AuditInterceptor } from "./commons/interceptors/audit.interceptor";
import { TokenRefreshInterceptor } from "./commons/interceptors/refresh-token.interceptor";
import { ResponseInterceptor } from "./commons/interceptors/response.interceptor";
import { AuditModule } from "./modules/audit/audit.module";
import { databaseConfig } from "./config/orm.config";
import {allConfigs} from "./config";
import { validate } from "./config/validate-env";
import { JwtAuthGuard } from "./commons/guards/auth.guard";
import { bullConfig } from "./config/bull.config";
import { mailerConfig } from "./config/mailer.config";
import { cacheConfig } from "./config/cache.config";
import { NotificationsModule } from "./notifications/notifications.module";
import { RedisModule } from "./redis/redis.module";
import { RedisConfig } from './config/redis.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate,
      load: [...allConfigs],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => databaseConfig(config),
    }),
    ScheduleModule.forRoot({
      cronJobs: true,
      intervals: true,
      timeouts: true,
    }),
    HttpModule.register({
      global: true,
      timeout: 5000,
      maxRedirects: 5,
    }),

    MailerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => mailerConfig(config),
    }),

    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => bullConfig(config),
    }),

    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => cacheConfig(config),
    }),
    RedisModule,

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
    AuthModule,
    AuditModule,
    UsersModule,
    SeederModule,
    WebsocketModule,
    NotificationsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: HttpLoggingInterceptor },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TokenRefreshInterceptor },
  ],
})
export class AppModule {}
