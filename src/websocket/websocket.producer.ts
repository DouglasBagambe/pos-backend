import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';

@Injectable()
export class WebsocketNotificationProducer {
  constructor(
    @InjectQueue('websocket-notifications')
    private readonly websocketQueue: Queue,
  ) {}

  async addBroadcastJob(data: any) {
    await this.websocketQueue.add('broadcast', data);
  }

}
