import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";

export enum NotificationChannel {
  EMAIL = "email",
  SLACK = "slack",
  WEBHOOK = "webhook",
  TEAMS = "teams",
}

export interface NotificationPayload {
  channel: NotificationChannel;
  recipient: string;
  subject?: string;
  message: string;
  metadata?: any;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  async send(payload: NotificationPayload): Promise<void> {
    try {
      switch (payload.channel) {
        case NotificationChannel.EMAIL:
          await this.sendEmail(payload);
          break;
        case NotificationChannel.SLACK:
          await this.sendSlack(payload);
          break;
        case NotificationChannel.WEBHOOK:
          await this.sendWebhook(payload);
          break;
        case NotificationChannel.TEAMS:
          await this.sendTenants(payload);
          break;
      }
    } catch (error) {
      this.logger.error(
        `Failed to send notification: ${error.message}`,
        error.stack,
      );
    }
  }

  async notifyApprovalRequest(request: any): Promise<void> {
    const message = `
🔔 New Approval Request

Action: ${request.actionType}
Requested by: ${request.requesterId}
Reason: ${request.reason}
${request.namespace ? `Namespace: ${request.namespace}` : ""}

Expires: ${request.expiresAt}

Click here to review: ${process.env.PLATFORM_URL}/approvals/${request.id}
    `.trim();

    // Send to team leaders (implement team leader lookup)
    await this.send({
      channel: NotificationChannel.SLACK,
      recipient: process.env.SLACK_APPROVALS_CHANNEL || "#approvals",
      message,
    });
  }

  async notifyApprovalApproved(request: any): Promise<void> {
    const message = `
✅ Approval Request Approved

Your request for ${request.actionType} has been approved.
${request.namespace ? `Namespace: ${request.namespace}` : ""}

You can now proceed with the action.
    `.trim();

    await this.send({
      channel: NotificationChannel.EMAIL,
      recipient: request.requester.email,
      subject: "Approval Request Approved",
      message,
    });
  }

  async notifyApprovalDenied(request: any): Promise<void> {
    const message = `
❌ Approval Request Denied

Your request for ${request.actionType} has been denied.
${request.namespace ? `Namespace: ${request.namespace}` : ""}

Please contact your team leader for more information.
    `.trim();

    await this.send({
      channel: NotificationChannel.EMAIL,
      recipient: request.requester.email,
      subject: "Approval Request Denied",
      message,
    });
  }

  async notifySecretRotation(secret: any): Promise<void> {
    const message = `
🔄 Secret Rotation Completed

Secret: ${secret.namespace}/${secret.key}
Version: ${secret.version}
Rotated at: ${new Date().toISOString()}

All applications using this secret should be updated.
    `.trim();

    await this.send({
      channel: NotificationChannel.SLACK,
      recipient: process.env.SLACK_ROTATIONS_CHANNEL || "#rotations",
      message,
    });
  }

  async notifySecretExpiring(secret: any, hoursUntil: number): Promise<void> {
    const message = `
⚠️ Secret Expiring Soon

Secret: ${secret.namespace}/${secret.key}
Expires in: ${hoursUntil} hours

Please schedule rotation before expiry.
    `.trim();

    await this.send({
      channel: NotificationChannel.SLACK,
      recipient: process.env.SLACK_ALERTS_CHANNEL || "#alerts",
      message,
    });
  }

  private async sendEmail(payload: NotificationPayload): Promise<void> {
    // Implement email sending using nodemailer or similar
    this.logger.log(
      `Sending email to ${payload.recipient}: ${payload.subject}`,
    );

    // Example with nodemailer (add to dependencies):
    /*
    const transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT),
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: payload.recipient,
      subject: payload.subject,
      text: payload.message,
    });
    */
  }

  private async sendSlack(payload: NotificationPayload): Promise<void> {
    const webhookUrl = process.env.SLACK_WEBHOOK_URL;

    if (!webhookUrl) {
      this.logger.warn("Slack webhook URL not configured");
      return;
    }

    await axios.post(webhookUrl, {
      channel: payload.recipient,
      text: payload.message,
      username: "Secrets Platform",
      icon_emoji: ":lock:",
    });

    this.logger.log(`Sent Slack notification to ${payload.recipient}`);
  }

  private async sendWebhook(payload: NotificationPayload): Promise<void> {
    await axios.post(payload.recipient, {
      message: payload.message,
      metadata: payload.metadata,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Sent webhook notification to ${payload.recipient}`);
  }

  private async sendTenants(payload: NotificationPayload): Promise<void> {
    // Implement Microsoft Tenants webhook
    this.logger.log(`Sending Tenants notification to ${payload.recipient}`);
  }
}
