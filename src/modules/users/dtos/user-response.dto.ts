import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '../entities/role.entity';
import { Permission } from '../entities/permissions.entity';
import { NotificationChannelEnum } from '../entities/user.entity';
import { NotificationLevelEnum } from 'src/modules/notification/entities/notification.entity';

export class UserResponseDto {
  @ApiProperty({
    description: 'Unique identifier for the user',
    example: 101,
  })
  id: number;

  @ApiPropertyOptional({
    description: 'User’s first name',
    example: 'Joseph',
  })
  firstname?: string;

  @ApiPropertyOptional({
    description: 'User’s last name',
    example: 'Balikuddembe',
  })
  lastname?: string;

  @ApiPropertyOptional({
    description: 'User’s email address',
    example: 'joseph.balikuddembe@gdexperts.com',
  })
  email?: string;

  @ApiPropertyOptional({
    description: 'Unique username for login or display purposes',
    example: 'baliksjoseph',
  })
  username?: string;

  @ApiPropertyOptional({
    description: 'User’s mobile phone number',
    example: '+256778123456',
  })
  phoneNumber?: string;

  @ApiPropertyOptional({
    description: 'Indicates whether the user is currently online',
    example: true,
  })
  isOnline?: boolean;

  @ApiPropertyOptional({
    description: 'Timestamp when the user was last active online',
    example: '2025-07-13T15:26:00.000Z',
  })
  lastSeen?: Date;

  @ApiPropertyOptional({
    description: 'Current account status of the user',
    example: 'Active',
    enum: ['Active', 'Pending', 'Suspended', 'Banned'],
  })
  accountStatus?: 'Active' | 'Pending' | 'Suspended' | 'Banned';

  @ApiPropertyOptional({
    description: 'Roles assigned to the user',
    type: () => [Role],
  })
  roles?: Role[];

  @ApiPropertyOptional({
    description: 'Additional permissions directly assigned to the user',
    type: () => [Permission],
  })
  extraPermissions?: Permission[];

  @ApiPropertyOptional({
    description: 'Notification channels the user subscribes to',
    isArray: true,
    enum: NotificationChannelEnum,
    example: ['EMAIL', 'SMS'],
  })
  channels?: NotificationChannelEnum[];

  @ApiPropertyOptional({
    description: 'Notification levels the user wants to receive',
    isArray: true,
    enum: NotificationLevelEnum,
    example: ['INFO', 'ALERT'],
  })
  levels?: NotificationLevelEnum[];

  @ApiPropertyOptional({
    description: 'ID of the user or admin who created this user account',
    example: 7,
  })
  createdBy?: number;

  @ApiPropertyOptional({
    description: 'Timestamp when this user was created',
    example: '2025-07-06T13:00:00.000Z',
  })
  createdAt?: Date;

  @ApiPropertyOptional({
    description: 'Timestamp when this user was last updated',
    example: '2025-07-10T18:23:00.000Z',
  })
  updatedAt?: Date;
}