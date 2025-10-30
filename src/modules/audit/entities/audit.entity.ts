import { BaseEntity } from 'src/commons/shared/entities/base.entity';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';
import { Entity, Column, Index } from 'typeorm';

@Entity('audit_logs')
@Index('idx_audit_action', ['action'])
@Index('idx_audit_entity', ['entityType', 'entityId'])
@Index('idx_audit_user', ['performedBy'])
@Index('idx_audit_timestamp', ['timestamp'])
@Index('idx_audit_ip', ['ipAddress'])
export class AuditLog extends BaseEntity {
  @Column({ type: 'varchar', length: 50 })
  action: AuditActionEnum;

  @Column({ name: 'entity_type', type: 'varchar',nullable: true })
  entityType: string;

  @Column({ name: 'entity_id', type:'jsonb', nullable: true })
  entityId: any;

  @Column({ name: 'entity_name', type: 'varchar', nullable: true })
  entityName: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'performed_by', type: 'varchar', nullable: true })
  performedBy: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  timestamp: Date;

  @Column({ name: 'session_id', type: 'varchar', nullable: true })
  sessionId: string;

  @Column({ name: 'ip_address', type: 'varchar', length: 45, nullable: true })
  ipAddress: string;

  @Column({ name: 'user_agent', type: 'varchar',  nullable: true })
  userAgent: string;

  @Column({ name: 'request_url', type: 'varchar',  nullable: true })
  requestUrl: string;

  @Column({ name: 'http_method', type: 'varchar', length: 10, nullable: true })
  httpMethod: string;

  @Column({ name: 'old_values', type: 'text', nullable: true })
  oldValues: string;

  @Column({ name: 'new_values', type: 'text', nullable: true })
  newValues: string;

  @Column({ type: 'boolean', default: true })
  success: boolean;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string;

  @Column({ name: 'execution_time_ms', type: 'bigint', nullable: true })
  executionTimeMs: number;

  @Column({ type: 'varchar', length: 20, default: 'INFO' })
  severity: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  module: string;

  @Column({ name: 'additional_data', type: 'text', nullable: true })
  additionalData: string;

  // ========= Helper methods =========

  markAsFailure(errorMessage: string) {
    this.success = false;
    this.errorMessage = errorMessage;
    this.severity = 'ERROR';
  }

  setExecutionTime(startTime: number) {
    this.executionTimeMs = Date.now() - startTime;
  }

  setTimestampNow() {
    this.timestamp = new Date();
  }

  markAsSuccess() {
    this.success = true;
    this.severity = 'INFO';
  }

  attachRequestMetadata(request: {
    ip?: string;
    userAgent?: string;
    url?: string;
    method?: string;
    sessionId?: string;
  }) {
    this.ipAddress = request.ip || null;
    this.userAgent = request.userAgent || null;
    this.requestUrl = request.url || null;
    this.httpMethod = request.method || null;
    this.sessionId = request.sessionId || null;
  }
}
