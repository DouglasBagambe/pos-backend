import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

import { OtpService } from './otp.service';
import { TotpService } from './totp.service';
import { LocationService } from './location.service';
import * as bcrypt from 'bcryptjs';
import { AuditService } from 'src/modules/audit/audit.service';
import { LoginAttemptService } from './login-attempt.service';
import { User } from 'src/modules/users/entities/user.entity';
import { AuthProvider, OtpMethod } from 'src/commons/shared/enums/user.enums';
import { UserService } from 'src/modules/users/services/users.service';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';

@Injectable()
export class PasswordAuthService {
  private readonly logger = new Logger(PasswordAuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly loginAttemptService: LoginAttemptService,
    private readonly auditService: AuditService,
    private readonly otpService: OtpService,
    private readonly totpService: TotpService,
    private readonly locationService: LocationService,
  ) {}

  async initiateLogin(
    user: User,
    data: {
      username: string,
      password: string,
      ip: string,
      userAgent: string,
      authProvider:AuthProvider
  }
  ): Promise<Boolean> {
    try{
    const { password,} = data;
    data.authProvider = AuthProvider.LOCAL;

    // Step 1: Check if user has set a password
    if (!user.password) {
      await this.loginAttemptService.handleLoginFailure({...data, message: 'Password not set'});
      throw new UnauthorizedException(
        'Please set your password using the link sent to your email',
      );
    }

    // Step 5: Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      await this.loginAttemptService.handleLoginFailure({
        ...data,
        message: 'Invalid password',
      });
      throw new UnauthorizedException('Wrong credentials provided');
    }
     return true;

  } catch (error) {
    this.logger.error(`Error during password authentication: ${error.message}`);
    throw error;  
  }
}
}
