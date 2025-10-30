// audit-cleanup.job.ts
import { Injectable, Logger, Scope } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from './entities/audit.entity';

@Injectable()
export class AuditCleanupJob {
  private readonly logger = new Logger(AuditCleanupJob.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  /**
   * Runs daily at 2 AM
   */
  @Cron('0 2 * * *')
  async scheduledCleanupOldAuditLogs(): Promise<void> {
    const retentionDays = this.config.get<number>('AUDIT_LOG_RETENTION_DAYS') ?? 365;
    try {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - retentionDays);

      // delete in batches to avoid long locks
      const batchSize = this.config.get<number>('AUDIT_CLEANUP_BATCH') ?? 5000;
      let totalDeleted = 0;

      // Loop batches
      for (;;) {
        const oldIds = await this.auditRepo
          .createQueryBuilder('a')
          .select('a.id')
          .where('a.createdAt < :cutoff', { cutoff })
          .orderBy('a.id', 'ASC')
          .limit(batchSize)
          .getRawMany<{ a_id: number }>();

        if (!oldIds.length) break;

        const ids = oldIds.map(r => r.a_id);
        await this.auditRepo.createQueryBuilder().delete().from(AuditLog).whereInIds(ids).execute();

        totalDeleted += ids.length;
        // Optional: small delay to reduce DB pressure
        // await new Promise(r => setTimeout(r, 50));
      }

      this.logger.log(
        `Cleanup complete: deleted ${totalDeleted} audit logs older than ${retentionDays} days`,
      );
    } catch (error) {
      this.logger.error('Audit log cleanup failed', error?.stack || error);
    }
  }
}
