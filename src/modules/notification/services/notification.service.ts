import { Injectable, Logger } from '@nestjs/common';
import { Repository } from 'typeorm';
import { EmailService } from './email.service';
import { SmsService } from './sms.service';
import { WhatsappService } from '../whatsapp.service';
import { TelegramService } from './telegram.service';
import { Notification, NotificationLevelEnum } from '../entities/notification.entity';
import { InjectRepository } from '@nestjs/typeorm';
import handlebars from 'handlebars';
import * as fs from 'fs';
import { User } from 'src/modules/users/entities/user.entity';
import { generateSecureOTP } from 'src/commons/utils/generateOTp';
import { UserService } from 'src/modules/users/services/users.service';
import { ConfigService } from '@nestjs/config';
import { Topic } from '../entities/topic.entity';
import { Subscription } from '../entities/subscription.entity';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationDelivery } from '../entities/notification-delivery.entity';
import { CreateNotificationDto } from '../dto/create-notification.dto';
import {
  AlertNotificationDto,
  EscalationNotificationDto,
} from 'src/modules/alerts/dto/alert-notification.dto';
const templateContent = fs.readFileSync('src/templates/email.template.hbs', 'utf-8');

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);
  private readonly host: string;
  constructor(
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
    private readonly whatsappService: WhatsappService,
    private readonly telegramService: TelegramService,
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    @InjectRepository(NotificationDelivery)
    private readonly notificationDeliveryRepository: Repository<NotificationDelivery>,
    private userService: UserService,
    private configService: ConfigService,
    @InjectRepository(Topic)
    private topicRepository: Repository<Topic>,
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
    @InjectQueue('wendi-notifications') private notifications: Queue,
  ) {
    this.host = this.configService.get('FRONTEND_HOST');
  }

  async handleNotification(createNotificationDto: CreateNotificationDto) {
    try {
      this.logger.log('Sending notification');
      // const data = JSON.parse(this.cleanAndFormatJson(createNotificationDto));
      const payload = await this.handleGrafanaNotification(createNotificationDto);
      await this.logNotification(createNotificationDto);

      // Send the notification through selected channels
      const subject = createNotificationDto.commonLabels.alertname;
      await this.emailService.sendSMTPEmail(payload.emailContent, subject);
      // Send SMS notifications for each generated message in the payload
      // for (const message of payload.messages) {
      //   await this.smsService.sendSms(message);
      //   await this.whatsappService.sendWhatsapp(message);
      // }
      // await this.telegramService.sendMessage(user.telegramChatId, message);
      // Log the delivery status for each user
    } catch (error) {
      this.logger.error('Error sending notification', error);
    }
  }

  // Logs a notification and saves it if it doesn't already exist
  async logNotification(payload: any): Promise<Notification[]> {
    const savedNotifications: Notification[] = [];

    if (Array.isArray(payload.alerts)) {
      for (const alert of payload.alerts) {
        const notification = this.notificationRepository.create({
          message: payload.message || alert.annotations?.summary || 'Alert received',
          receiver: payload.receiver,
          status: alert.status,
          level: NotificationLevelEnum.ALERT,
          fingerprint: alert.fingerprint,
          source: alert.generatorURL || payload.externalURL,
          labels: alert.labels,
          annotations: alert.annotations,
          startsAt: alert.startsAt ? new Date(alert.startsAt) : null,
          endsAt:
            alert.endsAt && alert.endsAt !== '0001-01-01T00:00:00Z' ? new Date(alert.endsAt) : null,
          dashboardURL: alert.dashboardURL,
        });

        const saved = await this.notificationRepository.save(notification);
        savedNotifications.push(saved);
      }
    }

    return savedNotifications;
  }

  // Logs delivery for a specific user for a given notification
  private async logNotificationDelivery(user: User, notification: Notification) {
    const existingDelivery = await this.notificationDeliveryRepository.findOne({
      where: { notification: { id: notification.id }, user: { id: user.id } },
    });

    if (!existingDelivery) {
      const delivery = this.notificationDeliveryRepository.create({
        notification,
        user,
        status: 'pending',
      });
      await this.notificationDeliveryRepository.save(delivery);
    }
  }

  /**
   * Process the incoming Grafana notification and send notifications via email, SMS, and WhatsApp.
   * @param data - The Grafana notification payload with a standard structure.
   */
  async handleGrafanaNotification(data: any): Promise<{
    emailContent: string;
    messages: any[];
  }> {
    const emailContent = await this.renderTemplate('email.template', data);
    // this.logger.debug(`Generating SMS content`);
    const messages = this.generateWhatsAppMessages(data.alerts);

    // this.logger.debug(`Generated WhatsApp content`);
    return {
      emailContent,
      messages,
    };
  }

  /**
   * Render a Handlebars template with the provided data.
   * @param templateName - The name of the template file (without extension).
   * @param data - The data to inject into the template.
   * @returns The rendered template string.
   */
  async renderTemplate(templateName: string, data: any): Promise<string> {
    // Construct the path to the template file
    try {
      // Register a simple equality helper for Handlebars
      handlebars.registerHelper('eq', (a, b) => a === b);
      // Read and compile the template file
      const template = handlebars.compile(templateContent);
      this.logger.log('Email notification generated');
      return template(data);
    } catch (error) {
      this.logger.error(`Error loading template ${templateName}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Cleans and correctly formats an input JSON string that may contain invalid elements,
   * such as trailing commas and Python-style "None".
   *
   * @param input A string representation of the JSON-like data.
   * @returns A valid JSON string, pretty-printed with 2 spaces.
   * @throws Error if the cleaned input cannot be parsed.
   */
  private cleanAndFormatJson(input: string): string {
    // If input is not a string, assume it's already a JSON object.
    if (typeof input !== 'string') {
      try {
        return JSON.stringify(input, null, 2);
      } catch (error) {
        throw new Error('Failed to stringify input object: ' + error.message);
      }
    }

    // Clean the string input:
    let cleaned = input.replace(/\bNone\b/g, 'null'); // Replace Python's None with null.
    // Remove trailing commas before } or ]
    cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

    try {
      const parsed = JSON.parse(cleaned);
      return JSON.stringify(parsed, null, 2);
    } catch (error) {
      throw new Error(`Invalid JSON input after cleaning: ${error.message}`);
    }
  }
  /**
   * Generates a WhatsApp message using Handlebars from a single alert.
   * The template uses the alert's annotations (summary, description, and next_steps).
   *
   * @param alert An alert object expected to have an `annotations` property.
   * @returns A string containing the WhatsApp message.
   */
  private generateWhatsAppMessage(alert: any): string {
    const templateSource = `
        {{annotations.summary}} \n
        {{annotations.description}}\n \n
        Next Steps: {{annotations.next_steps}}
   `;
    const template = handlebars.compile(templateSource);
    // Generate and return the message for the current alert.
    return template(alert);
  }

  /**
   * Generates an array of WhatsApp messages for an array of alerts.
   *
   * @param alerts An array of alert objects.
   * @returns An array of strings, each one a WhatsApp message.
   */
  private generateWhatsAppMessages(alerts: any[]): string[] {
    if (!Array.isArray(alerts)) {
      throw new Error('Expected alerts to be an array');
    }

    return alerts.map(alert => this.generateWhatsAppMessage(alert));
  }
  async subscribe(userId: number, topicId: number): Promise<Subscription> {
    const user = await this.userService.findOne(userId);
    const topic = await this.topicRepository.findOne({
      where: { id: topicId },
    });
    const subscription = this.subscriptionRepository.create({ user, topic });
    return this.subscriptionRepository.save(subscription);
  }

  async unsubscribe(userId: number, topicId: number): Promise<void> {
    await this.subscriptionRepository.delete({
      user: { id: userId },
      topic: { id: topicId },
    });
  }

  async publishMessage(topicId: number, message: string): Promise<void> {
    const subscriptions = await this.subscriptionRepository.find({
      where: { topic: { id: topicId } },
      relations: ['user'],
    });

    for (const subscription of subscriptions) {
      await this.notifications.add('new-email', {
        email: subscription.user.email,
        subject: `New message on ${subscription.topic.name}`,
        message,
      });
    }
  }

  async getSubscriptions(userId: number): Promise<Subscription[]> {
    return this.subscriptionRepository.find({
      where: { user: { id: userId } },
      relations: ['topic'],
    });
  }

  // add ticket status change notification to email queue

  async sendEmail(payload: any): Promise<void> {
    this.logger.debug(`Queueing notification to user ${JSON.stringify(payload, null, 2)}`);
    await this.notifications.add('email-queue', payload);
  }

  async sendSMS(payload: any): Promise<void> {
    this.logger.debug(`Queueing notification to user ${JSON.stringify(payload, null, 2)}`);
    await this.notifications.add('sms-queue', payload);
  }

  async triggerOTP(payload: { email?: string; phoneNumber?: string }) {
    const { phoneNumber, email } = payload;
    const otp = generateSecureOTP();
    if (email) {
      await this.sendEmail({
        email,
        message: `Your verification code is: ${otp} \n@${this.host} #${otp}`,
        type: 'info',
      });
    }
    if (phoneNumber) {
      await this.sendSMS({
        phoneNumber,
        message: `Your verification code is: ${otp} \n@${this.host} #${otp}`,
      });
    }
    return otp;
  }

  /// alerts

  async sendAlertNotification(alertData: AlertNotificationDto): Promise<void> {
    this.logger.debug(`Sending alert notification for alert ${alertData.alertId}`);

    try {
      // Get notification recipients based on severity
      const recipients = await this.getAlertRecipients(alertData.severity);

      // Send email notifications
      await this.sendEmailNotification({
        recipients,
        subject: `${alertData.severity} Alert: ${alertData.orderId}`,
        template: 'alert-notification',
        data: alertData,
      });

      // Send SMS for critical alerts
      if (alertData.severity === 'CRITICAL') {
        await this.sendSMSNotification({
          recipients: recipients.filter(r => r.phone),
          message: `CRITICAL ALERT: Order ${alertData.orderId} - ${alertData.reason}`,
        });
      }

      this.logger.log(`Alert notification sent successfully for alert ${alertData.alertId}`);
    } catch (error) {
      this.logger.error(`Failed to send alert notification: ${error.message}`, error.stack);
    }
  }

  async sendEscalationNotification(escalationData: EscalationNotificationDto): Promise<void> {
    this.logger.debug(`Sending escalation notification for alert ${escalationData.alertId}`);

    try {
      // Get senior staff recipients
      const recipients = await this.getEscalationRecipients();

      await this.sendEmailNotification({
        recipients,
        subject: `Alert Escalated: ${escalationData.orderId}`,
        template: 'escalation-notification',
        data: escalationData,
      });

      this.logger.log(
        `Escalation notification sent successfully for alert ${escalationData.alertId}`,
      );
    } catch (error) {
      this.logger.error(`Failed to send escalation notification: ${error.message}`, error.stack);
    }
  }

  private async getAlertRecipients(severity: string): Promise<any[]> {
    // Implementation to get recipients based on severity
    // This would typically query user roles and notification preferences
    const recipients = [];

    switch (severity) {
      case 'CRITICAL':
        recipients.push(
          { email: 'senior-analyst@postbank.co.ug', phone: '+256700000001' },
          { email: 'manager@postbank.co.ug', phone: '+256700000002' },
        );
        break;
      case 'HIGH':
        recipients.push(
          { email: 'analyst@postbank.co.ug', phone: '+256700000003' },
          { email: 'supervisor@postbank.co.ug' },
        );
        break;
      default:
        recipients.push({ email: 'alerts@postbank.co.ug' });
    }

    return recipients;
  }

  private async getEscalationRecipients(): Promise<any[]> {
    return [
      { email: 'cio@postbank.co.ug' },
      { email: 'senior-manager@postbank.co.ug' },
      { email: 'compliance@postbank.co.ug' },
    ];
  }

  private async sendEmailNotification(emailData: any): Promise<void> {
    // Implementation for email sending
    this.logger.debug(`Sending email to ${emailData.recipients.length} recipients`);
    // Integrate with your email service (SendGrid, AWS SES, etc.)
  }

  private async sendSMSNotification(smsData: any): Promise<void> {
    // Implementation for SMS sending
    this.logger.debug(`Sending SMS to ${smsData.recipients.length} recipients`);
    // Integrate with your SMS service
  }
}
