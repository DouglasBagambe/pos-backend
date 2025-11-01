import {
  Entity,
  Column,
  OneToMany,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Membership } from './membership.entity';
import { BaseEntity, IdType } from 'src/commons/shared/entities/base.entity';
import {
  TenantStatus,
  TenantType,
} from 'src/commons/shared/enums/tenants.enums';

@Entity('tenants')
@Index(['status'])
@Index(['type'])
export class Tenant extends BaseEntity<IdType.UUID> {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  // registered name
  @Column({ name: 'registered_name', length: 255, nullable: true })
  registeredName?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({
    type: 'enum',
    enum: TenantType,
    default: TenantType.BUSINESS,
  })
  type: TenantType;

  @Column({
    type: 'enum',
    enum: TenantStatus,
    default: TenantStatus.PENDING,
  })
  status: TenantStatus;

  @Column({ name: 'max_users', type: 'int', default: 10 })
  maxUsers: number;

  @Column({ name: 'current_users', type: 'int', default: 0 })
  currentUsers: number;

  @Column({ name: 'domain', length: 255, nullable: true, unique: true })
  domain?: string;

  // Additional fields related to the business, we can use this later for billing or categorization purposes and receipts
  @Column({ name: 'industry', length: 100, nullable: true })
  industry?: string;

  @Column({ name: 'website', length: 255, nullable: true })
  website?: string;

  @Column({ name: 'address', type: 'text', nullable: true })
  address?: string;

  @Column({ name: 'tin', length: 100, nullable: true })
  tin?: string;

  // vat registration number
  @Column({ name: 'vrn', length: 100, nullable: true })
  vrn?: string;

  @Column({ name: 'is_verified', default: false })
  isVerified: boolean;

  @Column({ name: 'suspended_at', type: 'timestamptz', nullable: true })
  suspendedAt?: Date;

  @Column({ name: 'suspended_by', type: 'uuid', nullable: true })
  suspendedBy?: string;

  @Column({ name: 'suspension_reason', type: 'text', nullable: true })
  suspensionReason?: string;

  @Column({ type: 'text', array: true, default: () => 'ARRAY[]::TEXT[]' })
  tags: string[];

  @Column({ type: 'jsonb', default: {} })
  settings: {
    allowSelfRegistration?: boolean;
    requireApproval?: boolean;
    defaultRole?: string;
    features?: string[];
    branding?: {
      logo?: string;
      primaryColor?: string;
      secondaryColor?: string;
    };
  };

  @Column({ type: 'jsonb', default: {} })
  metadata: Record<string, any>;

  @OneToMany(() => Membership, (tm) => tm.tenant, { cascade: true })
  members: Membership[];

  // Helper methods
  isActive(): boolean {
    return this.status === TenantStatus.ACTIVE;
  }
}
