import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Notification } from './notification.entity';
import { User } from 'src/modules/users/entities/user.entity';

@Entity()
export class NotificationDelivery {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Notification, { eager: true })
  @JoinColumn({ name: 'notificationId' })
  notification: Notification;

  @ManyToOne(() => User, { eager: true })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  status: string;

  @CreateDateColumn()
  createdAt: Date;
}
