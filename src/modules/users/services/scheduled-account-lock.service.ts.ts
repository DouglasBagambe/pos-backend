import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UserService } from './users.service';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { User } from '../entities/user.entity';

@Injectable()
export class ScheduledLockService {
  private readonly logger = new Logger(ScheduledLockService.name);

  constructor( @InjectRepository(User)
      private readonly userRepository: Repository<User>,) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async lockInactiveUsers() {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    this.logger.log(`Locking users inactive since ${ninetyDaysAgo.toISOString()}`);

    const usersToLock = await this.userRepository.find({
          where: {
            lastLoginAt: LessThanOrEqual(ninetyDaysAgo),
          },
        });;

    for (const user of usersToLock) {
      user.isLocked = true;
      user.accountStatus= 'Banned';
      await this.userRepository.save(user);
      this.logger.log(`Locked user: ${user.email}`);
    }

    this.logger.log(`Finished locking ${usersToLock.length} users`);
  }
}
