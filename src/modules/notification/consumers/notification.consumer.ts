import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { EmailService } from 'src/commons/utils/email.utils.service';

@Processor('notifications')
export class NotificationConsumer extends WorkerHost {
  private readonly emailService = new EmailService();
  private readonly logger = new Logger(NotificationConsumer.name);
  constructor() {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    try {
      switch (job.name) {
        case 'email-queue': {
          // const { recipients, subject, message, template, cc, body } = job.data;
          await this.emailService.sendEmail(job.data);
          break;
        }

        default:
          this.logger.error('Unknown job type: ' + job.name);
      }
    } catch (error) {
      this.logger.error('Error processing job: ' + job.name, error);
    }
  }
}
