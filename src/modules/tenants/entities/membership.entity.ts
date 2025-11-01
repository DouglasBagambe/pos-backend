import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  ManyToMany,
  JoinTable,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { User } from 'src/modules/users/entities/user.entity';
import { MembershipRole } from './membership-roles.entity';
import { BaseEntity, IdType } from 'src/commons/shared/entities/base.entity';
import { MembershipStatus } from 'src/commons/shared/enums/tenants.enums';

@Entity('tenant_members')
@Index(['tenantId', 'userId'], { unique: true })
@Index(['userId', 'status'])
export class Membership extends BaseEntity<IdType.UUID> {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant, (tenant) => tenant.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'phone_number', length: 20, nullable: true })
  phoneNumber?: string;

  @ManyToOne(() => User, (user) => user.memberships, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'is_owner', default: false })
  isOwner: boolean;

  @ManyToMany(() => MembershipRole, (role) => role.members, { eager: true })
  @JoinTable({
    name: 'member_roles',
    joinColumn: { name: 'member_id' },
    inverseJoinColumn: { name: 'role_id' },
  })
  roles: MembershipRole[];

  @Column({
    type: 'enum',
    enum: MembershipStatus,
    default: MembershipStatus.PENDING,
  })
  @Index()
  status: MembershipStatus;

  @Column({ name: 'department', length: 100, nullable: true })
  department?: string;

  @Column({ name: 'job_title', length: 100, nullable: true })
  jobTitle?: string;

  @Column({ name: 'last_accessed_at', type: 'timestamptz', nullable: true })
  lastAccessedAt?: Date;

  @Column({ type: 'jsonb', default: {} })
  permissions: {
    canInvite?: boolean;
    canRemove?: boolean;
    canEdit?: boolean;
    canViewReports?: boolean;
    canManageBilling?: boolean;
    customPermissions?: string[];
  };

  @Column({ type: 'jsonb', default: {} })
  metadata: Record<string, any>;

  isActive(): boolean {
    return this.status === MembershipStatus.ACTIVE;
  }
}
