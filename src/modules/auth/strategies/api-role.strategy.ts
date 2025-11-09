import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import { Request } from 'express';
import { ApiKeysService } from 'src/modules/tenants/services/apikey.service';

@Injectable()
export class ApiRoleStrategy extends PassportStrategy(Strategy, 'x-api-key') {
  constructor(private readonly apiKeyService: ApiKeysService) {
    super();
  }

  async validate(req: Request): Promise<any> {
    // Extract API key from header
    const key = req.headers['x-api-key'] as string;

    if (!key) {
      throw new UnauthorizedException('API key is required');
    }

    // Validate API key and get associated service/app
    const apiKey = await this.apiKeyService.validateApiKey(key);

    if (!apiKey) {
      throw new UnauthorizedException('Invalid API key');
    }

    if (!apiKey.isActive) throw new ForbiddenException('API key is disabled');

    // Check if API key has expired
    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
      throw new UnauthorizedException('API key has expired');
    }

    return {
      id: apiKey.id,
      name: apiKey.name,
      tenantId: apiKey.tenantId,
      roles: apiKey.creator.roles,
      type: 'approle',
    };
  }
}
