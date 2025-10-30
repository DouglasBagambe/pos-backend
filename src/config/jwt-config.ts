import { JwtModuleOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

export const jwtConfig = (configService: ConfigService): JwtModuleOptions => ({
  secret: configService.get<string>('JWT_SECRET'),
  signOptions: {
    expiresIn: configService.get<number>('JWT_EXPIRATION_TIME'),
  },
  verifyOptions: {
    algorithms: ['HS256'],
  },
  global: true,
  // Optional: You can add other options here if needed
});
