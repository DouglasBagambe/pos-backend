import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

// Controllers
import { AuthController } from './auth.controller';

// Services
import { PasswordAuthService } from './services/password-auth.service';
import { LocalActiveDirectoryService } from './services/active-directory.service';
import { SSOService } from './services/sso.service';
import { OtpService } from './services/otp.service';
import { TotpService } from './services/totp.service';
import { LocationService } from './services/location.service';
import { ActivationService } from './services/activation.service';
import { PasswordResetService } from './services/password-reset.service';

// Strategies
import { JwtStrategy } from './strategies/jwt.strategy';
import { ApiRoleStrategy } from './strategies/api-role.strategy';

// Other modules
import { UsersModule } from '../users/users.module';
import { AuditModule } from '../audit/audit.module';
import { LoginAttemptService } from './services/login-attempt.service';
import { User } from 'src/modules/users/entities/user.entity';
import { UserSession } from 'src/modules/users/entities/user-session.entity';
import { LoginAttempt } from 'src/modules/users/entities/login-attempt.entity';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { TenantsModule } from 'src/modules/tenants/tenant.module';
import { RedisModule } from 'src/redis/redis.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, UserSession, LoginAttempt]),
    UsersModule,
    PassportModule,
    JwtModule.registerAsync({
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: '15m',
        },
      }),
      inject: [ConfigService],
    }),
    NotificationsModule,
    AuditModule,
    TenantsModule,
  ],
  controllers: [AuthController],
  providers: [
    // Authentication Services
    PasswordAuthService,
    LocalActiveDirectoryService,
    SSOService,
    // 2FA Services
    OtpService,
    TotpService,

    // New Services
    ActivationService,
    PasswordResetService,

    // Utility Services
    LocationService,
    LoginAttemptService,

    // Strategies
    JwtStrategy,
    ApiRoleStrategy,
  ],
  exports: [
    PasswordAuthService,
    LocalActiveDirectoryService,
    SSOService,
    OtpService,
    TotpService,
    ActivationService,
    PasswordResetService,
    JwtModule,
  ],
})
export class AuthModule {}
