import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import { Request } from 'express';
import { AppRoleService } from 'src/modules/approle/approle.service';

@Injectable()
export class AppRoleStrategy extends PassportStrategy(Strategy, 'approle') {
  constructor(private readonly appRoleService: AppRoleService) {
    super();
  }

  async validate(req: Request): Promise<any> {
    // Extract API key from header
    const apiKey = req.headers['x-api-key'] as string;

    if (!apiKey) {
      throw new UnauthorizedException('API key is required');
    }

    // Validate API key and get associated service/app
    const appRole = await this.appRoleService.validateApiKey(apiKey);

    if (!appRole) {
      throw new UnauthorizedException('Invalid API key');
    }

    if (!appRole.isActive) {
      throw new UnauthorizedException('API key is disabled');
    }

    // Check if API key has expired
    if (appRole.expiresAt && appRole.expiresAt < new Date()) {
      throw new UnauthorizedException('API key has expired');
    }

    // Update last used timestamp
    await this.appRoleService.updateLastUsed(appRole.id, req.ip);

    return {
      id: appRole.id,
      name: appRole.name,
      tenantId: appRole.tenantId,
      permissions: appRole.permissions,
      type: 'approle',
    };
  }
}
