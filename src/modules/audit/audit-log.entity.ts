import { ActorType } from 'src/commons/shared/enums/user.enums';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';

@Entity('audit_logs')
// 🔹 single-field indexes (for fast filtering)
@Index(['tenantId'])
@Index(['actorId'])
@Index(['actionType'])
@Index(['resourceType'])
@Index(['timestamp'])
@Index(['sequence'])
// 🔹 composite index for tenant + action + time analytics
@Index('idx_audit_tenant_action_time', ['tenantId', 'actionType', 'timestamp'])
// actorId + resourceType + resourceId for quick lookups
@Index('idx_audit_actor_resource', ['actorId', 'resourceType', 'resourceId'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'bigint', generated: 'increment' })
  sequence: number;

  @Column({ name: 'attempt_id', nullable: true })
  attemptId?: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId?: string;

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId?: string;

  @Column({ name: 'actor_type', type: 'enum', enum: ActorType })
  actorType: ActorType;

  @Column({ name: 'actor_ip', type: 'inet', nullable: true })
  actorIp?: string;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent?: string;

  @Column({ name: 'request_id', type: 'uuid' })
  @Index()
  requestId: string;

  @Column({ name: 'session_id', type: 'uuid', nullable: true })
  sessionId?: string;

  @Column({ name: 'action_type', length: 128 })
  actionType: string;

  @Column({ name: 'resource_type', length: 128 })
  resourceType: string;

  @Column({ name: 'resource_id', length: 512 })
  resourceId: string;

  @Column({ length: 256, nullable: true })
  namespace?: string;

  @Column({ type: 'boolean', default: true })
  success: boolean;

  @Column({ name: 'before_hash', length: 64, nullable: true })
  beforeHash?: string;

  @Column({ name: 'after_hash', length: 64, nullable: true })
  afterHash?: string;

  @Column({ type: 'text', nullable: true })
  reason?: string;

  @Column({ name: 'approval_id', type: 'uuid', nullable: true })
  approvalId?: string;

  @Column({ name: 'mfa_verified', type: 'boolean', default: false })
  mfaVerified: boolean;

  @Column({ name: 'previous_log_hash', length: 64 })
  @Index()
  previousLogHash: string;

  @Column({ name: 'entry_hash', length: 64 })
  @Index()
  entryHash: string;

  @Column({ type: 'text', nullable: true })
  signature?: string;

  @Column({ type: 'jsonb', default: {} })
  metadata: Record<string, any>;

  @CreateDateColumn({ type: 'timestamptz' })
  timestamp: Date;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'actor_id' })
  actor: User;
}
