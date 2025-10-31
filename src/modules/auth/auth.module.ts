import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

// Controllers
import { AuthController } from './auth.controller';

// Services
import { PasswordAuthService } from './password-auth.service';
import { MtnAdService } from './mtn-ad.service';
import { SSOService } from './sso.service';
import { OtpService } from './otp.service';
import { TotpService } from './totp.service';
import { LocationService } from './location.service';
import { ActivationService } from './activation.service';
import { PasswordResetService } from './password-reset.service';

// Strategies
import { JwtStrategy } from './strategies/jwt.strategy';
import { AppRoleStrategy } from './strategies/approle.strategy';

// Other modules
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuditModule } from '../audit/audit.module';
import { TenantsModule } from '../tenants/tenants.module';
import { UserSession } from 'src/database/entities/user-session.entity';
import { LoginAttempt } from 'src/database/entities/login-attempt.entity';
import { LoginAttemptService } from './login-attempt.service';
import { AppRoleModule } from '../approle/approle.module';
import { User } from 'src/database/entities/user.entity';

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
    AppRoleModule,
    NotificationsModule,
    AuditModule,
    TenantsModule,
  ],
  controllers: [AuthController],
  providers: [
    // Authentication Services
    PasswordAuthService,
    MtnAdService,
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
    AppRoleStrategy,
  ],
  exports: [
    PasswordAuthService,
    MtnAdService,
    SSOService,
    OtpService,
    TotpService,
    ActivationService,
    PasswordResetService,
    JwtModule,
  ],
})
export class AuthModule {}
