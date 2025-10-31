import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('login_attempts')
@Index(['email', 'success', 'attemptedAt'])
@Index(['userId', 'attemptedAt'])
export class LoginAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  @Index()
  userId?: string;

  @ManyToOne(() => User, (user) => user.loginAttempts, { nullable: true })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ length: 255 })
  @Index()
  email: string;

  @Column({ name: 'auth_provider', length: 50 })
  authProvider: string; // 'mtn-ad', 'microsoft', 'google', 'local'

  @Column({ default: false })
  @Index()
  success: boolean;

  @Column({ nullable: true, length: 500 })
  message?: string;

  @Column({ type: 'inet' })
  ip: string;

  @Column({ name: 'user_agent', type: 'text' })
  userAgent: string;

  @CreateDateColumn({ name: 'attempted_at', type: 'timestamptz' })
  @Index()
  attemptedAt: Date;

  @Column({ type: 'jsonb', default: {} })
  metadata: Record<string, any>;
}
