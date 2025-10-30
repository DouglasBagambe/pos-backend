// auth.module.ts
import { Module, Global, forwardRef } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UsersModule } from 'src/modules/users/users.module';
import { AuthService } from './services/auth.service';
import { PasswordResetService } from './services/password-reset.service';
import { AuthController } from './controllers/auth.controller';
import { PasswordResetController } from './controllers/password-reset.controller';
import { NotificationModule } from 'src/modules/notification/notification.module';
import { AuditModule } from 'src/modules/audit/audit.module';
import { LdapApiService } from './services/ldap-api.service';
import { Reflector } from '@nestjs/core';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.get<string>('JWT_EXPIRATION_TIME') ?? '1h' },
      }),
    }),
    AuditModule,
    forwardRef(() => UsersModule),
    NotificationModule,
  ],
  providers: [JwtStrategy, AuthService, PasswordResetService, LdapApiService],
  controllers: [AuthController, PasswordResetController],
})
export class AuthModule {
  constructor(private reflector: Reflector) {
    this.reflector = reflector;
  }
}
