import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from 'src/modules/users/services/users.service';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { NotificationService } from 'src/modules/notification/services/notification.service';
import { User } from 'src/modules/users/entities/user.entity';

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly notificationService: NotificationService,
    private readonly configService: ConfigService,
  ) {}

  async sendPasswordResetEmail(email: string): Promise<void> {
    const user = await this.userService.findOneByEmail(email);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const token = this.jwtService.sign(
      { id: user.id },
      {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: '1h', // Token expires in 1 hour
      },
    );

    const resetLink = `${this.configService.get<string>('FRONTEND_URL')}/reset-password?token=${token}`;
    const emailBody = `Please click the following link to reset your password: ${resetLink}`;

    await this.notificationService.sendEmail({
      subject: 'Password Reset',
      body: emailBody,
      recipients: [email],
      template: 'confirm-password-reset',
    });
  }

  async resetPassword(
    token: string,
    newPassword: string,
    performedBy: User,
    ipAddress: string,
  ): Promise<void> {
    try {
      const decoded = this.jwtService.verify(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });

      const user = await this.userService.findOne(decoded.id);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      await this.userService.update(user.id, { password: newPassword }, performedBy, ipAddress);

      // Send email notification
      const emailBody = `Your password has been successfully reset. If you did not initiate this request, please contact us immediately.`;
      await this.notificationService.sendEmail({
        subject: 'Password Reset Notification',
        body: emailBody,
        recipients: [user.email],
        template: 'password-reset-notification',
      });
    } catch (err) {
      throw new BadRequestException('Invalid or expired token');
    }
  }

  // change password, recieve old password and new password, check if old password is correct, then update password
  async updatePassword(
    user: any,
    oldPassword: string,
    newPassword: string,
    performedBy: User,
    ipAddress: string,
    update ?: boolean,
  ): Promise<string> {
    try {
      if (!user) {
        throw new NotFoundException('User not found');
      }

      if (update) {
        const isPasswordValid = await bcrypt.compare(oldPassword, user.password);
        if (!isPasswordValid) {
          throw new BadRequestException('Invalid old password');
        }
      }
      await this.userService.update(user.id, { password: newPassword }, performedBy, ipAddress);

      // Send email notification
      const emailBody = `Your password has been successfully changed.`;
      await this.notificationService.sendEmail({
        subject: 'Password Change Notification',
        body: emailBody,
        recipients: [user.email],
        template: 'password-reset-notification',
      });
      return 'Password changed successfully';
    } catch (err) {
      throw new BadRequestException('Failed to change password');
    }
  }
}
