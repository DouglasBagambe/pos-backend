import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { createHash, randomBytes } from 'crypto';
import { ApiKey } from '../entities/apikey.entity';
import { MembershipService } from './membership.service';
import { CreateApiKeyDto } from '../dto/apikey.dto';

@Injectable()
export class ApiKeysService {
  constructor(
    @InjectRepository(ApiKey) private readonly apiKeyRepo: Repository<ApiKey>,
    private readonly membershipService: MembershipService,
  ) {}

  async createApiKey(userId: string, dto: CreateApiKeyDto) {
    const member = await this.membershipService.isOwner({userId, tenantId: dto.tenantId});
    
    if (!member)
      throw new ForbiddenException(
        'You are not an active member of this tenant',
      );

    const key = `sk_${randomBytes(32).toString('hex')}`;
    const hash = createHash('sha256').update(key).digest('hex');

    const apiKey = this.apiKeyRepo.create({
      tenantId: dto.tenantId,
      userId,
      createdBy: member.id,
      keyHash: hash,
      name: dto.name,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
    });

    const saved = await this.apiKeyRepo.save(apiKey);

    return {
      id: saved.id,
      key, // only returned once
      name: saved.name,
      tenantId: saved.tenantId,
      createdAt: saved.createdAt,
      expiresAt: saved.expiresAt,
    };
  }

  async revokeApiKey(userId: string, id: string) {
    const apiKey = await this.apiKeyRepo.findOne({ where: { id, userId } });
    if (!apiKey) throw new NotFoundException('API key not found');
    apiKey.isActive = false;
    return this.apiKeyRepo.save(apiKey);
  }

  async validateApiKey(
    key: string,
  ): Promise<ApiKey | null> {
    const hash = createHash('sha256').update(key).digest('hex');
    const apiKey = await this.apiKeyRepo.findOne({
      where: { keyHash: hash},
      relations: ['tenant', 'user', ],
    });
    if (!apiKey) return null;
    apiKey.lastUsedAt = new Date();
    await this.apiKeyRepo.save(apiKey);
    return apiKey;
  }

  async listUserKeys(userId: string) {
    return this.apiKeyRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }
}
