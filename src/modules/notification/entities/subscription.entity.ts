import { Entity, PrimaryGeneratedColumn, ManyToOne, CreateDateColumn } from 'typeorm';
import { User } from 'src/modules/users/entities/user.entity';
import { Topic } from './topic.entity';

@Entity()
export class Subscription {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, user => user.subscriptions)
  user: User;

  @ManyToOne(() => Topic)
  topic: Topic;

  @CreateDateColumn()
  createdAt: Date;
}
