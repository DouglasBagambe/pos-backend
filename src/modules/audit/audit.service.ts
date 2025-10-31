import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { AuditLog } from '../../database/entities/audit-log.entity';
import * as crypto from 'crypto';
import { ActorType } from 'src/common/constants/users.enum';

@Injectable()
export class AuditService {
  private lastLogHash: string = '';

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
  ) {
    this.initializeLastHash();
  }

  private async initializeLastHash(): Promise<void> {
    const lastLog = await this.auditRepository.find({
      order: { sequence: 'DESC' },
      take: 1,
    });

    if (lastLog) {
      this.lastLogHash = lastLog[0].entryHash;
    }
  }

  async log(data: {
    actorId: string;
    actorType: ActorType;
    actorIp: string;
    userAgent?: string;
    requestId: string;
    sessionId?: string;
    actionType: string;
    resourceType: string;
    resourceId: string;
    namespace?: string;
    beforeHash?: string;
    afterHash?: string;
    reason?: string;
    approvalId?: string;
    mfaVerified?: boolean;
    success?: boolean;
    metadata?: any;
  }): Promise<AuditLog> {
    // Calculate entry hash
    const entryData = JSON.stringify({
      ...data,
      timestamp: new Date().toISOString(),
      previousLogHash: this.lastLogHash,
    });

    const entryHash = crypto
      .createHash('sha256')
      .update(entryData)
      .digest('hex');

    // Create audit log entry
    const log = this.auditRepository.create({
      ...data,
      previousLogHash: this.lastLogHash,
      entryHash,
      mfaVerified: data.mfaVerified || false,
    });

    const savedLog = await this.auditRepository.save(log);

    // Update last hash for chain
    this.lastLogHash = entryHash;

    return savedLog;
  }

  async logAuthenticationEvent(data: {
    username: string;
    action: string;
    success: boolean;
    reason?: string;
    ipAddress: string;

  }): Promise<void> {
    await this.log({
      actorId: data.username,
      actorType: ActorType.USER,
      actionType: data.action,
      resourceType: 'auth',
      resourceId: data.username,
      success: data.success,
      reason: data.reason,
      actorIp: data.ipAddress,
      requestId: crypto.randomUUID(), 
    });
  }

  async findAll(filters: {
    tenantId?: string;
    userId?: string;
    actorType?: ActorType;
    actionType?: string;
    resourceType?: string;
    resourceId?: string;
    namespace?: string;
    from?: Date;
    to?: Date;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ logs: AuditLog[]; total: number }> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const queryBuilder = this.auditRepository.createQueryBuilder('log');

    if (filters.userId) {
      queryBuilder.andWhere('log.actorId = :userId', {
        userId: filters.userId,
      });
    }

    if (filters.actorType) {
      queryBuilder.andWhere('log.actorType = :actorType', {
        actorType: filters.actorType,
      });
    }

    if (filters.actionType) {
      queryBuilder.andWhere('log.actionType = :actionType', {
        actionType: filters.actionType,
      });
    }

    if (filters.resourceType) {
      queryBuilder.andWhere('log.resourceType = :resourceType', {
        resourceType: filters.resourceType,
      });
    }

    if (filters.namespace) {
      queryBuilder.andWhere('log.namespace = :namespace', {
        namespace: filters.namespace,
      });
    }

    if (filters.from && filters.to) {
      queryBuilder.andWhere('log.timestamp BETWEEN :from AND :to', {
        from: filters.from,
        to: filters.to,
      });
    }

    if (filters.search) {
      queryBuilder.andWhere(
        '(log.actorId LIKE :search OR log.actionType LIKE :search OR log.resourceId LIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    queryBuilder.orderBy('log.sequence', 'DESC').skip(skip).take(limit);

    const [logs, total] = await queryBuilder.getManyAndCount();

    return { logs, total };
  }

  async verifyChain(
    fromSequence: number,
    toSequence: number,
  ): Promise<{
    valid: boolean;
    errors: Array<{ sequence: number; error: string }>;
  }> {
    const logs = await this.auditRepository.find({
      where: {
        // sequence: Between(fromSequence, toSequence), // TypeORM Between
      },
      order: { sequence: 'ASC' },
    });

    const errors: Array<{ sequence: number; error: string }> = [];
    let previousHash = '';

    for (const log of logs) {
      // Skip first log
      if (log.sequence === fromSequence && fromSequence === 1) {
        previousHash = log.entryHash;
        continue;
      }

      // Verify previous hash matches
      if (log.previousLogHash !== previousHash) {
        errors.push({
          sequence: log.sequence,
          error: 'Previous hash mismatch',
        });
      }

      // Recompute entry hash
      const entryData = JSON.stringify({
        actorId: log.actorId,
        actorType: log.actorType,
        actionType: log.actionType,
        resourceId: log.resourceId,
        timestamp: log.timestamp.toISOString(),
        previousLogHash: log.previousLogHash,
      });

      const computedHash = crypto
        .createHash('sha256')
        .update(entryData)
        .digest('hex');

      if (computedHash !== log.entryHash) {
        errors.push({
          sequence: log.sequence,
          error: 'Entry hash verification failed',
        });
      }

      previousHash = log.entryHash;
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  async export(filters: any): Promise<Buffer> {
    const { logs } = await this.findAll(filters);

    const exportData = {
      exportedAt: new Date().toISOString(),
      filters,
      logs,
      signature: this.signExport(logs),
    };

    return Buffer.from(JSON.stringify(exportData, null, 2));
  }

  private signExport(logs: AuditLog[]): string {
    // In production, sign with HSM key
    const data = JSON.stringify(logs.map((l) => l.entryHash));
    return crypto.createHash('sha256').update(data).digest('hex');
  }
}
