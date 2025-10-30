import { HttpService } from '@nestjs/axios';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

@Injectable()
export class LdapApiService {
  private readonly logger = new Logger(LdapApiService.name);
  private readonly AD_API_SERVICE: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.AD_API_SERVICE = this.configService.get<string>('LDAP_API_SERVICE');
  }

  async authenticate(email: string, password: string) {
    try {
      this.logger.debug(`Attempting LDAP login for ${email} to ${this.AD_API_SERVICE}`);
      const payload = { email, password };
      // log request and response
      this.logger.debug(`LDAP login request for ${email}`);
      const response$ = await firstValueFrom(
        this.httpService.post(this.AD_API_SERVICE, payload, {
          headers: {
            'Content-Type': 'application/json',
          },
        }),
      );

      this.logger.debug(
        `LDAP login successful for ${email}, response: ${JSON.stringify(response$.data)}`,
      );

      return response$.data;
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response) {
        const { status, data } = axiosError.response;
        this.logger.error(
          `LDAP API returned error ${status} for ${email}: ${JSON.stringify(data)}`,
        );

        if (status === 401) {
          throw new UnauthorizedException('Invalid credentials');
        }

        if (status === 422) {
          throw new InternalServerErrorException(
            `Invalid request format or data: ${JSON.stringify(data)}`,
          );
        }

        throw new InternalServerErrorException('LDAP authentication failed');
      }

      this.logger.error(`LDAP API error for ${email}: ${error.message}`);
      throw new InternalServerErrorException(error.message || 'Login failed');
    }
  }
}
