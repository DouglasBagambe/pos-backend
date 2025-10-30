import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { GeneralWebsocketGateway } from './websocket.gateway';
import { AuthModule } from '../modules/auth/auth.module';
import { BullModule } from '@nestjs/bullmq';
import { WebsocketNotificationConsumer } from './websocket.processor';
import { WebsocketNotificationProducer } from './websocket.producer';

@Module({
  imports: [
    ConfigModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute
        limit: 100, // 100 requests per minute per IP
      },
    ]),
    BullModule.registerQueue({ name: 'websocket-notifications' }),
  ],
  providers: [
    GeneralWebsocketGateway,
    WebsocketNotificationConsumer,
    WebsocketNotificationProducer,
  ],
  exports: [
    GeneralWebsocketGateway,
    WebsocketNotificationConsumer,
    WebsocketNotificationProducer,
  ],
})
export class WebsocketModule {}
