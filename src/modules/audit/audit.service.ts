import { Injectable, OnModuleInit, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import * as crypto from 'crypto';
import { AuditLog } from './audit-log.entity';
import { ActorType } from 'src/commons/shared/enums/user.enums';

@Injectable()
export class AuditService implements OnModuleInit {
  private lastLogHash = '';

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
  ) {}

  async onModuleInit() {
    const last = await this.auditRepository.find({
      order: { sequence: 'DESC' },
      take: 1,
    });
    if (last.length) this.lastLogHash = last[0].entryHash;
  }

  /** Core logging entry — chain-linked and hash-verified */
  async log(data: {
    tenantId?: string;
    userId?: string;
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
    attemptId?: number;
  }): Promise<AuditLog> {
    // Always get the latest hash from DB to avoid race conditions
    const [last] = await this.auditRepository.find({
      order: { sequence: 'DESC' },
      take: 1,
    });
    const previousLogHash = last?.entryHash || '';

    const timestamp = new Date();

    // deterministic entry payload for hashing
    const entryData = JSON.stringify({
      ...data,
      timestamp: timestamp.toISOString(),
      previousLogHash,
    });

    const entryHash = crypto
      .createHash('sha256')
      .update(entryData)
      .digest('hex');

    const log = this.auditRepository.create({
      ...data,
      tenantId: data.tenantId,
      actorId: data.userId,
      timestamp,
      previousLogHash,
      entryHash,
      mfaVerified: data.mfaVerified ?? false,
      success: data.success ?? true,
    });

    const saved = await this.auditRepository.save(log);
    this.lastLogHash = entryHash; // local cache update
    return saved;
  }

  /** Simple auth-related logging shortcut */
  async logAuthenticationEvent(data: {
    username: string;
    action: string;
    success: boolean;
    ipAddress: string;
    tenantId?: string;
    reason?: string;
    attemptId?: number;
  }): Promise<void> {
    await this.log({
      tenantId: data.tenantId,
      actorId: data.username,
      actorType: ActorType.USER,
      actorIp: data.ipAddress,
      requestId: crypto.randomUUID(),
      actionType: data.action,
      resourceType: 'auth',
      resourceId: data.username,
      success: data.success,
      reason: data.reason,
      attemptId: data.attemptId,
    });
  }

  /** Query paginated audit logs */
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
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;

    const qb = this.auditRepository.createQueryBuilder('log');

    if (filters.tenantId)
      qb.andWhere('log.tenantId = :tenantId', { tenantId: filters.tenantId });
    if (filters.userId)
      qb.andWhere('log.userId = :userId', { userId: filters.userId });
    if (filters.actorType)
      qb.andWhere('log.actorType = :actorType', {
        actorType: filters.actorType,
      });
    if (filters.actionType)
      qb.andWhere('log.actionType = :actionType', {
        actionType: filters.actionType,
      });
    if (filters.resourceType)
      qb.andWhere('log.resourceType = :resourceType', {
        resourceType: filters.resourceType,
      });
    if (filters.namespace)
      qb.andWhere('log.namespace = :namespace', {
        namespace: filters.namespace,
      });
    if (filters.from && filters.to)
      qb.andWhere('log.timestamp BETWEEN :from AND :to', {
        from: filters.from,
        to: filters.to,
      });
    if (filters.search)
      qb.andWhere(
        `(log.actorId ILIKE :search OR log.actionType ILIKE :search OR log.resourceId ILIKE :search)`,
        { search: `%${filters.search}%` },
      );

    qb.orderBy('log.sequence', 'DESC').skip(skip).take(limit);

    const [logs, total] = await qb.getManyAndCount();
    return { logs, total };
  }

  /** Validate the audit hash chain integrity */
  async verifyChain(fromSequence = 1, toSequence?: number) {
    const qb = this.auditRepository
      .createQueryBuilder('log')
      .orderBy('log.sequence', 'ASC');
    if (toSequence)
      qb.where('log.sequence BETWEEN :from AND :to', {
        from: fromSequence,
        to: toSequence,
      });

    const logs = await qb.getMany();
    if (!logs.length) throw new BadRequestException('No logs in range');

    const errors: Array<{ sequence: number; error: string }> = [];
    let prevHash = '';

    for (const log of logs) {
      if (log.sequence === fromSequence && fromSequence === 1) {
        prevHash = log.entryHash;
        continue;
      }
      if (log.previousLogHash !== prevHash) {
        errors.push({
          sequence: log.sequence,
          error: 'Previous hash mismatch',
        });
      }

      const recomputedData = JSON.stringify({
        actorId: log.actorId,
        actorType: log.actorType,
        actionType: log.actionType,
        resourceType: log.resourceType,
        resourceId: log.resourceId,
        timestamp: log.timestamp.toISOString(),
        previousLogHash: log.previousLogHash,
      });

      const recomputedHash = crypto
        .createHash('sha256')
        .update(recomputedData)
        .digest('hex');
      if (recomputedHash !== log.entryHash) {
        errors.push({
          sequence: log.sequence,
          error: 'Entry hash verification failed',
        });
      }
      prevHash = log.entryHash;
    }

    return { valid: errors.length === 0, errors };
  }

  /** Export logs + verification signature */
  async export(filters: any): Promise<Buffer> {
    const { logs } = await this.findAll(filters);
    const exportData = {
      exportedAt: new Date().toISOString(),
      filters,
      count: logs.length,
      logs,
      signature: this.signExport(logs),
    };
    return Buffer.from(JSON.stringify(exportData, null, 2));
  }

  private signExport(logs: AuditLog[]): string {
    const chain = logs.map((l) => l.entryHash).join('');
    return crypto.createHash('sha256').update(chain).digest('hex');
  }
}
