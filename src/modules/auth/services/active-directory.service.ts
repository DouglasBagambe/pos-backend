import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { User } from 'src/modules/users/entities/user.entity';
import { LoginAttemptService } from './login-attempt.service';
import { AuthProvider, UserStatus } from 'src/commons/shared/enums/user.enums';
import { UserService } from '../../users/services/users.service';

@Injectable()
export class LocalActiveDirectoryService {
  private readonly logger = new Logger(LocalActiveDirectoryService.name);
  private readonly ACTIVE_DIRECTORY_URL: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly userService: UserService,
    private readonly loginAttemptService: LoginAttemptService,
  ) {
    this.ACTIVE_DIRECTORY_URL = this.configService.get<string>(
      'ACTIVE_DIRECTORY_URL',
    );
  }

  /**
   * Authenticate user against MTN AD and initiate login flow.
   */
  async initiateLogin(
    user: User,
    data:{
      username: string,
      password: string,
      ip: string,
      userAgent: string,
      authProvider:AuthProvider
    },
  ): Promise<Boolean> {
    const { username, password,} = data;
    data.authProvider = AuthProvider.ACTIVE_DIRECTORY;

    // Authenticate with AD
    try {
      const response = await firstValueFrom(
        this.httpService.post(this.ACTIVE_DIRECTORY_URL, {
          username,
          password,
        }),
      );

      if (!response?.data) {
        throw new Error('AD service unavailable');
      }

      const {
        userName,
        displayName,
        phoneNumber,
        emailAddress,
        authenticated,
        authSystemError,
        authUserError,
      } = response.data;

      if (authSystemError || authUserError) {
        this.logger.error(
          `AD Error for ${username}: ${authSystemError || authUserError}`,
        );
        throw new UnauthorizedException('Authentication failed');
      }

      if (!authenticated) {
        await this.loginAttemptService.handleLoginFailure(
          {
            ...data,
            message: 'Invalid credentials',
          }
        );
        throw new UnauthorizedException('Invalid username or password');
      }

      // Sync user fields
      const [firstname, ...lastnameParts] = displayName?.split(' ') || [];
      const lastname = lastnameParts.join(' ') || '';

      user.firstname = firstname || user.firstname;
      user.lastname = lastname || user.lastname;
      user.phoneNumber = phoneNumber || user.phoneNumber;
      user.email = emailAddress?.toLowerCase() || user.email;
      user.username = userName?.toLowerCase() || user.username;

      if (user.status === UserStatus.APPROVED) {
        user.status = UserStatus.ACTIVE;
      }

     this.userService.saveUpdatedUser(user);
      return true;
    } catch (error) {
      this.logger.error(
        `AD Authentication error: ${error?.message ?? error}`,
      );
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      await this.loginAttemptService.handleLoginFailure({
        ...data,
        message: 'AD Authentication service error',
      }
      );
      throw new UnauthorizedException('AD Authentication failed');
    }
  }

}
