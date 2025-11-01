import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { ConfigService } from '@nestjs/config';
import { User } from 'src/modules/users/entities/user.entity';
import { UserStatus } from 'src/commons/shared/enums/user.enums';
import { Tenant } from 'src/modules/tenants/entities/tenant.entity';
import { MembershipRoleEnum } from 'src/commons/shared/enums/tenants.enums';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly mailerService: MailerService,
    private readonly configService: ConfigService,
  ) {}

  async sendUserCreatedEmail(user: User, createdBy: string): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Welcome to bpos - Account Created',
        template: 'user-created',
        context: {
          name: user.getFullName(),
          email: user.email,
          createdBy,
          platformUrl: this.configService.get('PLATFORM_URL'),
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`User created email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send user created email: ${error.message}`);
    }
  }

  async sendUserApprovedEmail(user: User, approvedBy: string): Promise<void> {
    const isExternalUser = !user.isMtnUser();
    const passwordSetupToken = isExternalUser
      ? await this.generatePasswordSetupLink(user.id)
      : null;

    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Your bpos Account Has Been Approved',
        template: 'user-approved',
        context: {
          name: user.getFullName(),
          email: user.email,
          approvedBy,
          isExternalUser,
          passwordSetupLink: passwordSetupToken,
          loginUrl: this.configService.get('PLATFORM_URL'),
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`User approved email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send user approved email: ${error.message}`);
    }
  }

  async sendStatusChangeEmail(
    user: User,
    oldStatus: UserStatus,
    newStatus: UserStatus,
    changedBy: string,
    reason?: string,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: `bpos Account Status Update`,
        template: 'status-change',
        context: {
          name: user.getFullName(),
          oldStatus,
          newStatus,
          changedBy,
          reason,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`Status change email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send status change email: ${error.message}`);
    }
  }

  async sendOtpEmail(email: string, name: string, otp: string): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: email,
        subject: 'Your bpos Login Code',
        template: 'otp-email',
        context: {
          name,
          otp,
          expiryMinutes: 10,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`OTP email sent to ${email}`);
    } catch (error) {
      this.logger.error(`Failed to send OTP email: ${error.message}`);
    }
  }

  async sendUnusualLocationEmail(
    user: User,
    location: {
      ip: string;
      country?: string;
      city?: string;
    },
    timestamp: Date,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: '⚠️ Unusual Login Location Detected',
        template: 'unusual-location',
        context: {
          name: user.getFullName(),
          ip: location.ip,
          country: location.country || 'Unknown',
          city: location.city || 'Unknown',
          timestamp: timestamp.toLocaleString(),
          wasYou: true,
          securityUrl: `${this.configService.get('PLATFORM_URL')}/settings/security`,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`Unusual location email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send unusual location email: ${error.message}`,
      );
    }
  }

  async sendAccountLockedEmail(
    user: User,
    reason: string,
    unlockTime: Date,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: '🔒 Your bpos Account Has Been Locked',
        template: 'account-locked',
        context: {
          name: user.getFullName(),
          reason,
          unlockTime: unlockTime.toLocaleString(),
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`Account locked email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send account locked email: ${error.message}`,
      );
    }
  }

  async sendPasswordResetEmail(user: User, resetToken: string): Promise<void> {
    const resetUrl = `${this.configService.get('PLATFORM_URL')}/reset-password?token=${resetToken}`;

    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Reset Your bpos Password',
        template: 'password-reset',
        context: {
          name: user.getFullName(),
          resetUrl,
          expiryHours: 24,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`Password reset email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send password reset email: ${error.message}`,
      );
    }
  }

  async sendTotpEnabledEmail(user: User): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Two-Factor Authentication Enabled',
        template: 'totp-enabled',
        context: {
          name: user.getFullName(),
          enabledAt: new Date().toLocaleString(),
          securityUrl: `${this.configService.get('PLATFORM_URL')}/settings/security`,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`TOTP enabled email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send TOTP enabled email: ${error.message}`);
    }
  }

  async sendTenantRoleChangedEmail(
    user: User,
    team: Tenant,
    newRole: MembershipRoleEnum,
    oldRole: MembershipRoleEnum,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Your Tenant Role Has Changed',
        template: 'team-role-changed',
        context: {
          name: user.getFullName(),
          teamName: team.name,
          newRole,
          oldRole,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`Tenant role changed email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send team role changed email: ${error.message}`,
      );
    }
  }

  async sendOwnershipTransferredEmail(
    newOwner: User,
    oldOwner: User,
    team: Tenant,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: newOwner.email,
        subject: 'Tenant Ownership Transferred',
        template: 'ownership-transferred',
        context: {
          name: newOwner.getFullName(),
          oldOwnerName: oldOwner.getFullName(),
          teamName: team.name,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`Ownership transferred email sent to ${newOwner.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send ownership transferred email: ${error.message}`,
      );
    }
  }

  async sendRemovedFromTenantEmail2(user: User, team: Tenant): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Removed from Tenant',
        template: 'removed-from-team',
        context: {
          name: user.getFullName(),
          teamName: team.name,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });

      this.logger.log(`Removed from team email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send removed from team email: ${error.message}`,
      );
    }
  }

  /**
   * Send activation OTP email
   */
  async sendActivationOtp(user: User, otpCode: string): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Activate Your bpos Account',
        template: 'activation-otp',
        context: {
          title: 'Activate Your Account - bpos',
          name: user.getFullName(),
          otpCode: otpCode,
        },
      });
      this.logger.log(`Activation OTP email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send activation OTP email: ${error.message}`,
      );
    }
  }

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(user: User): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Welcome to bpos!',
        template: 'welcome',
        context: {
          title: 'Welcome to bpos',
          name: user.getFullName(),
          email: user.email,
          registeredDate: new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
        },
      });
      this.logger.log(`Welcome email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send welcome email: ${error.message}`);
    }
  }

  /**
   * Send password reset OTP email
   */
  async sendPasswordResetOtp(user: User, otpCode: string): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Reset Your bpos Password',
        template: 'password-reset-otp',
        context: {
          title: 'Password Reset - bpos',
          name: user.getFullName(),
          otpCode: otpCode,
        },
      });
      this.logger.log(`Password reset OTP email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send password reset OTP email: ${error.message}`,
      );
    }
  }

  /**
   * Send password reset confirmation email
   */
  async sendPasswordResetConfirmation(
    user: User,
    ipAddress?: string,
    device?: string,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Your Password Has Been Changed',
        template: 'password-reset-confirmation',
        context: {
          title: 'Password Changed - bpos',
          name: user.getFullName(),
          email: user.email,
          changedDate: new Date().toLocaleString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          ipAddress: ipAddress || 'Unknown',
          device: device || 'Unknown Device',
        },
      });
      this.logger.log(
        `Password reset confirmation email sent to ${user.email}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send password reset confirmation email: ${error.message}`,
      );
    }
  }

  /**
   * Send removed from team email
   */
  async sendRemovedFromTenantEmail(user: User, team: Tenant): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Removed from Tenant',
        template: 'removed-from-team',
        context: {
          title: 'Tenant Access Removed - bpos',
          name: user.getFullName(),
          teamName: team.name,
          removedDate: new Date().toLocaleString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });
      this.logger.log(`Removed from team email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send removed from team email: ${error.message}`,
      );
    }
  }

  /**
   * Send team invitation email
   */
  async sendTenantInvitationEmail(
    user: User,
    team: Tenant,
    inviter: User,
    role: string,
    invitationLink: string,
    expirationDays: number = 7,
  ): Promise<void> {
    try {
      const permissions = this.getRolePermissions(role);

      await this.mailerService.sendMail({
        to: user.email,
        subject: `You're Invited to Join ${team.name}`,
        template: 'team-invitation',
        context: {
          title: 'Tenant Invitation - bpos',
          name: user.getFullName(),
          teamName: team.name,
          inviterName: inviter.getFullName(),
          role: role,
          invitationLink: invitationLink,
          expirationDays: expirationDays,
          expirationDate: new Date(
            Date.now() + expirationDays * 24 * 60 * 60 * 1000,
          ).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
          permissions: permissions,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });
      this.logger.log(`Tenant invitation email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send team invitation email: ${error.message}`,
      );
    }
  }

  /**
   * Send role changed email
   */
  async sendRoleChangedEmail(
    user: User,
    team: Tenant,
    oldRole: string,
    newRole: string,
    changedBy: User,
  ): Promise<void> {
    try {
      const newPermissions = this.getRolePermissions(newRole);
      const oldPermissions = this.getRolePermissions(oldRole);
      const removedPermissions = oldPermissions.filter(
        (p) => !newPermissions.includes(p),
      );
      const isPromotion = this.isRolePromotion(oldRole, newRole);

      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Your Tenant Role Has Been Updated',
        template: 'role-changed',
        context: {
          title: 'Role Changed - bpos',
          name: user.getFullName(),
          teamName: team.name,
          oldRole: oldRole,
          newRole: newRole,
          changedBy: changedBy.getFullName(),
          changeDate: new Date().toLocaleString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
          newPermissions: newPermissions,
          removedPermissions:
            removedPermissions.length > 0 ? removedPermissions : null,
          isPromotion: isPromotion,
          dashboardLink: `${this.configService.get('APP_URL')}/teams/${team.id}`,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });
      this.logger.log(`Role changed email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send role changed email: ${error.message}`);
    }
  }

  /**
   * Send account approved email
   */
  async sendAccountApprovedEmail(user: User): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Account Approved - Welcome to bpos!',
        template: 'account-approved',
        context: {
          title: 'Account Approved - bpos',
          name: user.getFullName(),
          email: user.email,
          accountType: user.accountType || 'Standard',
          approvalDate: new Date().toLocaleString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
          loginLink: `${this.configService.get('APP_URL')}/login`,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });
      this.logger.log(`Account approved email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send account approved email: ${error.message}`,
      );
    }
  }

  /**
   * Send account rejected email
   */
  async sendAccountRejectedEmail(
    user: User,
    rejectionReason?: string,
    canReapply: boolean = false,
    reapplyDate?: Date,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Account Application Update',
        template: 'account-rejected',
        context: {
          title: 'Account Application Update - bpos',
          name: user.getFullName(),
          applicationDate: user.createdAt.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
          reviewDate: new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
          rejectionReason: rejectionReason || null,
          canReapply: canReapply,
          reapplyMessage: canReapply
            ? 'You are welcome to submit a new application after addressing the issues mentioned above.'
            : null,
          reapplyDate: reapplyDate
            ? reapplyDate.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })
            : null,
          reapplyLink: canReapply
            ? `${this.configService.get('APP_URL')}/register`
            : null,
          referenceId: user.id,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });
      this.logger.log(`Account rejected email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send account rejected email: ${error.message}`,
      );
    }
  }

  /**
   * Send new device login alert email
   */
  async sendNewDeviceLoginEmail(
    user: User,
    device: string,
    browser: string,
    location: string,
    ipAddress: string,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'New Device Login Detected',
        template: 'new-device-login',
        context: {
          title: 'New Device Login - bpos',
          name: user.getFullName(),
          loginDate: new Date().toLocaleString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          device: device,
          browser: browser,
          location: location,
          ipAddress: ipAddress,
          securityLink: `${this.configService.get('APP_URL')}/security`,
          devicesLink: `${this.configService.get('APP_URL')}/security/devices`,
          supportEmail: this.configService.get('SUPPORT_EMAIL'),
        },
      });
      this.logger.log(`New device login email sent to ${user.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send new device login email: ${error.message}`,
      );
    }
  }

  /**
   * Helper: Get permissions for a given role
   */
  private getRolePermissions(role: string): string[] {
    const permissions = {
      admin: [
        'Manage all team members',
        'Access all vaults',
        'Create and delete vaults',
        'Modify team settings',
        'View audit logs',
        'Invite new members',
      ],
      manager: [
        'Manage team members',
        'Access shared vaults',
        'Create new vaults',
        'View team activity',
        'Invite new members',
      ],
      member: [
        'Access shared vaults',
        'Upload documents',
        'View team activity',
      ],
      viewer: ['View shared vaults', 'Download documents'],
    };

    return permissions[role.toLowerCase()] || permissions.member;
  }

  /**
   * Helper: Check if role change is a promotion
   */
  private isRolePromotion(oldRole: string, newRole: string): boolean {
    const roleHierarchy = ['viewer', 'member', 'manager', 'admin'];
    const oldIndex = roleHierarchy.indexOf(oldRole.toLowerCase());
    const newIndex = roleHierarchy.indexOf(newRole.toLowerCase());
    return newIndex > oldIndex;
  }

  private async generatePasswordSetupLink(userId: string): Promise<string> {
    // This would call user service to generate a token
    const token = 'generated-token'; // Replace with actual token generation
    return `${this.configService.get('PLATFORM_URL')}/set-password?token=${token}`;
  }
}
