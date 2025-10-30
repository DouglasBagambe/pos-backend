import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToMany,
  JoinTable,
  DeleteDateColumn,
  Index,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';

import { Subscription } from 'src/modules/notification/entities/subscription.entity';
import { Role } from './role.entity';
import { Permission } from './permissions.entity';
import { ExportAudit } from 'src/modules/export/entities/export-audit.entity';
import { LoginAttemptEntity } from './login-attempts.entity';

export enum NotificationChannelEnum {
  WHATSAPP = 'WHATSAPP',
  SMS = 'SMS',
  EMAIL = 'EMAIL',
  TELEGRAM = 'TELEGRAM',
}

export enum NotificationLevelEnum {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ALERT = 'ALERT',
  ERROR = 'ERROR',
}

@Entity()
@Index(['email'])
@Index(['username'])
@Index(['phoneNumber'])
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  firstname: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  lastname: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  username?: string;

  @Column({ type: 'varchar', length: 255, select: false, nullable: true })
  @Index()
  password?: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  phoneNumber?: string;

  @Column({ type: 'boolean', default: false })
  isOnline?: boolean;

  @Column({ type: 'boolean', default: false })
  isLocked?: boolean;

  @Column({ type: 'timestamp', nullable: true })
  lockedUntil?: Date;

  @Column({ type: 'timestamp', nullable: true })
  lastSeen?: Date;

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt: Date | null;

  @Column({ select: false, type: 'boolean', default: false })
  isEmailVerified?: boolean;

  @Column({ default: 'Pending' })
  accountStatus: string;

  // 5 DIGIT OTP CODE
  @Column({ type: 'varchar', length: 5, nullable: true })
  otp: string;

  @ManyToMany(() => Role, role => role.users, { eager: true })
  @JoinTable()
  roles: Role[];

  @ManyToMany(() => Permission, permission => permission.users)
  @JoinTable({
    name: 'user_extra_permissions',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'permission_id', referencedColumnName: 'id' },
  })
  extraPermissions: Permission[];

  @Column({
    type: 'enum',
    enum: NotificationChannelEnum,
    array: true,
  })
  channels: NotificationChannelEnum[];

  @Column({
    type: 'enum',
    enum: NotificationLevelEnum,
    array: true,
  })
  levels: NotificationLevelEnum[];

  @OneToMany(() => Subscription, subscription => subscription.user)
  subscriptions: Subscription[];

  @OneToMany(() => ExportAudit, downloads => downloads.user)
  downloads: ExportAudit[];

  @OneToMany(() => LoginAttemptEntity, attempt => attempt.user)
  loginAttempts: LoginAttemptEntity[];

  @Column({ type: Number, nullable: true })
  createdBy?: number;

  @Column({ type: Number, nullable: true })
  lastEditedBy?: number;

  @Column({ type: 'varchar', nullable: true })
  activatedBy?: string;

  @Column({ type: 'timestamp', nullable: true })
  activatedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt: Date;

  getAuthorities() {
    const roleNames = this.roles?.map(role => role.name) || [];

    const permissionsFromRoles =
      this.roles?.flatMap(role => role.permissions?.map(p => p.code)) || [];

    const extraPermissionCodes = this.extraPermissions || [];

    // Merge and deduplicate
    const allPermissions = Array.from(new Set([...permissionsFromRoles, ...extraPermissionCodes]));

    return {
      roles: roleNames,
      permissions: allPermissions,
    };
  }
  // Methods
  getFullName(): string {
    const first = this.firstname?.trim() || '';
    const last = this.lastname?.trim() || '';

    if (!first && !last) return '';
    if (!first) return last;
    if (!last) return first;

    return `${first} ${last}`;
  }

  getDisplayName(): string {
    const fullName = this.getFullName();
    return fullName || this.username || this.email;
  }

  hasRole(roleName: string): boolean {
    return this.roles?.some(role => role.name === roleName) || false;
  }

  hasPermission(permissionName: string): boolean {
    // Check role permissions
    const rolePermissions = this.roles?.flatMap(role => role.permissions) || [];
    const hasRolePermission = rolePermissions.some(
      permission => permission.name === permissionName,
    );

    // Check extra permissions
    const hasExtraPermission =
      this.extraPermissions?.some(permission => permission.name === permissionName) || false;

    return hasRolePermission || hasExtraPermission;
  }

  isActive(): boolean {
    return this.accountStatus === 'Active';
  }

  canReceiveNotification(channel: NotificationChannelEnum, level: NotificationLevelEnum): boolean {
    return this.channels.includes(channel) && this.levels.includes(level);
  }

  @BeforeInsert()
  @BeforeUpdate()
  validateChannelsAndLevels() {
    // Ensure arrays are properly initialized
    if (!this.channels) this.channels = [];
    if (!this.levels) this.levels = [];

    // Remove duplicates
    this.channels = [...new Set(this.channels)];
    this.levels = [...new Set(this.levels)];
  }
}
