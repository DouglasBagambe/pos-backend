// src/notification/notification.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { Topic } from './entities/topic.entity';
import { Subscription } from './entities/subscription.entity';
import { NotificationController } from './controllers/notification.controller';
import { NotificationConsumer } from './consumers/notification.consumer';
import { UsersModule } from 'src/modules/users/users.module';
import { SMSNotificationConsumer } from './consumers/sms-notification.consumer';
import { Notification } from './entities/notification.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { EmailService } from './services/email.service';
import { SmsService } from './services/sms.service';
import { WhatsappService } from './whatsapp.service';
import { TelegramService } from './services/telegram.service';
import { HttpModule } from '@nestjs/axios';
import { NotificationService } from './services/notification.service';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([Topic, Subscription, Notification, NotificationDelivery]),
    BullModule.registerQueue({
      name: 'wendi-notifications',
    }),
    UsersModule,
  ],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    NotificationConsumer,
    SMSNotificationConsumer,
    EmailService,
    SmsService,
    WhatsappService,
    TelegramService,
  ],
  exports: [NotificationService, EmailService, SmsService, WhatsappService, TelegramService],
})
export class NotificationModule {}
