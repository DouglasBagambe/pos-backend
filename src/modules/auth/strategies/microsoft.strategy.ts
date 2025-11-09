import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-microsoft';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MicrosoftStrategy extends PassportStrategy(Strategy, 'microsoft') {
  constructor(private configService: ConfigService) {
    super({
      clientID: configService.get<string>('MICROSOFT_CLIENT_ID'),
      clientSecret: configService.get<string>('MICROSOFT_CLIENT_SECRET'),
      callbackURL: configService.get<string>('MICROSOFT_CALLBACK_URL'),
      scope: ['user.read'],
      tenant: configService.get<string>('MICROSOFT_TENANT', 'common'),
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
  ): Promise<any> {
    const { id, displayName, emails, name } = profile;

    const user = {
      externalId: id,
      email:
        emails?.[0]?.value ||
        profile._json?.mail ||
        profile._json?.userPrincipalName,
      firstname: name?.givenName || displayName?.split(' ')[0] || '',
      lastname:
        name?.familyName || displayName?.split(' ').slice(1).join(' ') || '',
      profilePicture: null,
      authProvider: 'microsoft',
      accessToken,
      refreshToken,
    };

    return user;
  }
}
