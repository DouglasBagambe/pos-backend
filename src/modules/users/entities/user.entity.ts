import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import {
  OtpMethod,
  UserRole,
  UserStatus,
} from 'src/commons/shared/enums/user.enums';
import { Membership } from 'src/modules/tenants/entities/membership.entity';
import { LoginAttempt } from './login-attempt.entity';
import { BaseEntity, IdType } from 'src/commons/shared/entities/base.entity';

@Entity('users')
@Index(['email'])
@Index(['username'])
export class User extends BaseEntity<IdType.UUID> {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 255 })
  email: string;

  @Column({ length: 255 })
  firstname: string;

  @Column({ length: 255 })
  lastname: string;

  @Column({ unique: true, length: 50, nullable: true })
  username?: string;

  @Column({ name: 'phone_number', length: 20, nullable: true })
  phoneNumber?: string;

  @Column({ name: 'auth_provider', length: 50, default: 'local' })
  authProvider: string;

  @Column({ name: 'external_id', nullable: true, length: 255 })
  externalId?: string;

  // TOTP (Google/Microsoft Authenticator) Fields
  @Column({ name: 'totp_enabled', default: false })
  totpEnabled: boolean;

  @Exclude()
  @Column({ name: 'totp_secret', type: 'bytea', nullable: true })
  totpSecret?: Buffer;

  @Column({ name: 'totp_verified', default: false })
  totpVerified: boolean;

  // MFA (Multi-Factor Authentication) Fields
  @Column({ name: 'mfa_enabled', default: false })
  mfaEnabled: boolean;

  @Exclude()
  @Column({ name: 'mfa_secret', type: 'bytea', nullable: true })
  mfaSecret?: Buffer;

  @Column({ name: 'mfa_verified', default: false })
  mfaVerified: boolean;

  // OTP (Email/SMS) Fields
  @Column({ name: 'otp_enabled', default: true })
  otpEnabled: boolean;

  @Column({
    name: 'otp_method',
    type: 'enum',
    enum: OtpMethod,
    default: OtpMethod.EMAIL,
  })
  otpMethod: OtpMethod;

  @Exclude()
  @Column({ name: 'otp_code', length: 6, nullable: true })
  @Index()
  otpCode?: string;

  @Exclude()
  @Column({ name: 'otp_expires_at', type: 'timestamptz', nullable: true })
  otpExpiresAt?: Date;

  @Column({ name: 'otp_attempts', default: 0 })
  otpAttempts: number;

  @Column({ name: 'otp_verified_at', type: 'timestamptz', nullable: true })
  otpVerifiedAt?: Date;

  @Exclude()
  @Column({ length: 255, nullable: true })
  password?: string;

  @Exclude()
  @Column({ name: 'password_reset_token', type: 'bytea', nullable: true })
  passwordResetToken?: Buffer;

  @Exclude()
  @Column({ name: 'password_created_at', nullable: true, type: 'timestamptz' })
  passwordCreatedAt?: Date;

  @Exclude()
  @Column({ name: 'password_changed_at', nullable: true, type: 'timestamptz' })
  passwordChangedAt?: Date;

  @Exclude()
  @Column({ name: 'password_history', type: 'text', nullable: true })
  passwordHistory?: string;

  @Exclude()
  @Column({ name: 'password_expires_at', type: 'timestamptz', nullable: true })
  passwordExpiresAt?: Date;

  @Exclude()
  @Column({
    name: 'password_reset_expires',
    type: 'timestamptz',
    nullable: true,
  })
  passwordResetExpires?: Date;

  @Column({ name: 'account_type', length: 50, nullable: true })
  accountType?: string; // e.g., 'Standard'

  @Column({
    type: 'enum',
    enum: UserStatus,
    default: UserStatus.PENDING,
  })
  @Index()
  status: UserStatus;

  @Column({
    type: 'enum',
    enum: UserRole,
    array: true,
    default: [UserRole.MEMBER],
  })
  @Index()
  roles: UserRole[];

  @Column({ name: 'is_locked', default: false })
  @Index()
  isLocked: boolean;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil?: Date;

  @Column({ name: 'failed_login_attempts', default: 0 })
  failedLoginAttempts: number;

  @Column({ name: 'last_failed_login', type: 'timestamptz', nullable: true })
  lastFailedLogin?: Date;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt?: Date;

  @Column({ name: 'last_login_ip', type: 'inet', nullable: true })
  lastLoginIp?: string;

  @Column({ name: 'is_online', default: false })
  isOnline: boolean;

  @Column({ name: 'last_login_location', type: 'jsonb', nullable: true })
  lastLoginLocation?: {
    country?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
  };

  @Column({ name: 'known_locations', type: 'jsonb', default: [] })
  knownLocations: Array<{
    ip: string;
    country?: string;
    city?: string;
    lastSeen: string;
  }>;

  @Column({ name: 'approved_by', type: 'uuid', nullable: true })
  approvedBy?: string;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'jsonb', default: {} })
  metadata: Record<string, any>;

  @OneToMany(() => Membership, (tm) => tm.user)
  memberships: Membership[];

  @OneToMany(() => LoginAttempt, (attempt) => attempt.user)
  loginAttempts: LoginAttempt[];

  canLogin(): boolean {
    if (this.isLocked && this.lockedUntil && this.lockedUntil > new Date()) {
      return false;
    }
    return (
      this.status === UserStatus.ACTIVE || this.status === UserStatus.APPROVED
    );
  }

  requiresPasswordSetup(): boolean {
    return (
      this.authProvider === 'local' &&
      !this.password &&
      (this.status === UserStatus.APPROVED ||
        this.status === UserStatus.PENDING)
    );
  }

  isMtnUser(): boolean {
    return this.email.endsWith('@mtn.com') || this.authProvider === 'mtn-ad';
  }

  isLocationKnown(ip: string, country?: string): boolean {
    if (!this.knownLocations || this.knownLocations.length === 0) {
      return false;
    }

    return this.knownLocations.some(
      (loc) =>
        loc.ip === ip ||
        (country && loc.country?.toLowerCase() === country.toLowerCase()),
    );
  }
  getFullName(): string {
    return `${this.firstname} ${this.lastname}`.trim();
  }

  hasMfa(): boolean {
    return this.mfaEnabled && !!this.mfaSecret && this.mfaVerified;
  }

  hasOtp(): boolean {
    return this.otpEnabled && !!this.otpMethod;
  }

  /**
   * Determine if user must complete 2FA or OTP during login.
   * This covers TOTP, Push, or Fallback OTP.
   */
  requires2FA(): boolean {
    return this.hasMfa() || this.hasOtp();
  }

  /**
   * Determine primary vs fallback auth mode.
   * MFA (TOTP) is prioritized, OTP (email/SMS) fallback.
   */
  getPreferred2FAMethod(): 'mfa' | 'otp' | 'none' {
    if (this.hasMfa()) return 'mfa';
    if (this.hasOtp()) return 'otp';
    return 'none';
  }

  isActive(): boolean {
    return this.status === UserStatus.ACTIVE && !this.isLocked;
  }
}
