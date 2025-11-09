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
import { BaseEntity, IdType } from 'src/commons/shared/entities/base.entity';
import { AuthProvider } from 'src/commons/shared/enums/user.enums';

@Entity('login_attempts')
@Index(['username', 'success', 'attemptedAt'])
@Index(['userId', 'attemptedAt'])
export class LoginAttempt extends BaseEntity<IdType.NUMBER> {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'uuid', nullable: true })
  @Index()
  userId?: string;

  @ManyToOne(() => User, (user) => user.loginAttempts, { nullable: true })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ length: 255, nullable: true })
  @Index()
  username: string;

  @Column({
    name: 'auth_provider',
    type: 'enum',
    enum: AuthProvider,
    nullable: true,
  })
  authProvider?: AuthProvider;

  @Column({ default: false })
  @Index()
  success: boolean;

  @Column({ nullable: true, length: 500 })
  message?: string;

  @Column({ nullable: true, length: 10, default:'pending' })
  status?: string;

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
