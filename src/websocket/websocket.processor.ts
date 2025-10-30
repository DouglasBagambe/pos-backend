import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { GeneralWebsocketGateway } from './websocket.gateway';

@Processor('websocket-notifications')
export class WebsocketNotificationConsumer extends WorkerHost {
  private readonly logger = new Logger(WebsocketNotificationConsumer.name);
  constructor(private readonly gateway: GeneralWebsocketGateway) {
    super();
  }

  async process(job: Job): Promise<void> {
    try {
      switch (job.name) {
        case 'broadcast':
          this.logger.debug('Sending Alert Notification to all clients', JSON.stringify(job.data, null, 2 ));
          this.gateway.handleAlertNotification(job.data);
          break;
        default:
          this.logger.error('Unknown job type:', job.name);
      }
    } catch (error) {
      console.error('Error processing job:', error);
    }
  }

  
}
