import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

export enum NotificationLevelEnum {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ALERT = 'ALERT',
  ERROR = 'ERROR',
}

@Entity()
export class Notification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  receiver?: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  status?: string;

  @Column({
    type: 'enum',
    enum: NotificationLevelEnum,
    default: NotificationLevelEnum.INFO,
  })
  level: NotificationLevelEnum;

  @Column({ type: 'varchar', length: 255, nullable: true })
  source?: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  fingerprint?: string;

  @Column({ type: 'jsonb', nullable: true })
  labels?: Record<string, string>;

  @Column({ type: 'jsonb', nullable: true })
  annotations?: Record<string, string>;

  @Column({ type: 'timestamp', nullable: true })
  startsAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  endsAt?: Date;

  @Column({ type: 'varchar', length: 500, nullable: true })
  dashboardURL?: string;

  @CreateDateColumn()
  createdAt: Date;
}
