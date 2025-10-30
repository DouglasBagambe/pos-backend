import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, ManyToOne } from 'typeorm';
import { User } from './user.entity';

@Entity('login_attempts')
@Index(['email', 'success', 'attemptedAt'])
export class LoginAttemptEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  @Index()
  email: string;

  @Column({ default: false })
  @Index()
  success: boolean;

  @Column({ default: 'pending' })
  @Index()
  status: string;

  @Column({ nullable: true })
  message: string;

  @Column()
  ipAddress: string;

  @Column()
  userAgent: string;

  // OTP code if applicable
  @Column({ nullable: true })
  @Index()
  otp: string;

  // otp usage count
  @Column({ default: 0, type: 'int', nullable: true })
  otpUsageCount: number;

  // Is OTP Verified
  @Column({ default: false })
  @Index()
  isOtpVerified: boolean;

  @Column({ type: 'timestamp', nullable: true })
  otpExpiresAt: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  otpVerified: Date | null;

  @CreateDateColumn()
  attemptedAt: Date;

  @ManyToOne(() => User, user => user.loginAttempts, { nullable: true})
  @Index()
  user: User;

  verifyOtp(otp: string): boolean {
    if (this.otp && this.otp === otp) {
      this.isOtpVerified = true;
      this.otpVerified = new Date();
      return true;
    }
    return false;
  }
}
