import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsOptional,
  MinLength,
  MaxLength,
  IsBoolean,
  IsPhoneNumber,
  IsDateString,
  IsArray,
  IsNotEmpty,
} from 'class-validator';
import { PermissionEnum } from 'src/commons/shared/enums/permissions.enum';
import { UserRole } from 'src/commons/shared/enums/user-role.enum';
import { Subscription } from 'src/modules/notification/entities/subscription.entity';
import { User } from '../entities/user.entity';

export class CreateUserDto {
  @ApiProperty({
    description: 'First name of the User',
    example: 'John',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(255)
  firstname?: string;

  @ApiProperty({
    description: 'Last name of the User',
    example: 'Doe',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(255)
  lastname?: string;

  @ApiProperty({
    description: 'Unique email of the User',
    example: 'johndoe@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Unique username of the User',
    example: 'balikujo',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(255)
  username?: string;

  @ApiProperty({
    description: 'Password of the User (not returned in responses)',
    example: 'StrongP@ssw0rd!',
    required: false,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password?: string;

  @ApiProperty({
    description: 'Phone number of the User',
    example: '+256781234567',
    required: false,
  })
  @IsPhoneNumber(null)
  phoneNumber?: string;

  @IsOptional()
  @IsBoolean()
  isOnline?: boolean;

  @ApiProperty({
    description: 'Extra permissions of the User',
    example: [1, 2, 3],
    required: false,
  })
  @IsOptional()
  extraPermissions?: (number | PermissionEnum)[];

  @IsOptional()
  createdBy?: number;

  performedBy?: User;
  lastEditedBy?: number;

  @IsOptional()
  @IsDateString()
  lastSeen?: Date;

  @ApiProperty({
    description: 'Roles assigned to the User',
    required: false,
  })
  @IsOptional()
  @IsArray()
  roles: (number | UserRole)[];

  @IsOptional()
  @IsArray()
  subscriptions?: Subscription[];
}

export class UpdateUserDto {
  @ApiProperty({
    description: 'First name of the User',
    example: 'John',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  firstname?: string;

  @ApiProperty({
    description: 'Last name of the User',
    example: 'Doe',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  lastname?: string;

  @ApiProperty({
    description: 'Unique email of the User',
    example: 'johndoe@example.com',
    required: false,
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({
    description: 'Unique username of the User',
    example: 'john_doe',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  username?: string;

  @ApiProperty({
    description: 'Phone number of the User',
    example: '+256781234567',
    required: false,
  })
  @IsOptional()
  @IsPhoneNumber(null)
  phoneNumber?: string;

  @ApiProperty({
    description: 'Password of the User (not returned in responses)',
    example: 'StrongP@ssw0rd!',
    required: false,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password?: string;

  @IsOptional()
  @IsBoolean()
  isOnline?: boolean;

  @IsOptional()
  @IsDateString()
  lastSeen?: Date;

  @ApiProperty({
    description: 'Roles assigned to the User',
    required: false,
  })
  @IsOptional()
  @IsArray()
  roles?: any[];

  @IsOptional()
  @IsDateString()
  lastLoginAt?: Date;

  @IsOptional()
  @IsArray()
  subscriptions?: Subscription[];

  accountStatus?: string;
  lastEditedBy?: number;
}

export class CreateExtraPermissionsDto {
  @ApiProperty({ example: [PermissionEnum.ALERT_MANAGEMENT_CREATE, PermissionEnum.ALERT_MANAGEMENT_READ] })
  @IsArray()
  @IsNotEmpty({ each: true })
  permissions: PermissionEnum[];
}

export class RemovePermissionsDto {
  @ApiProperty({ example: [PermissionEnum.ALERT_MANAGEMENT_CREATE, PermissionEnum.ALERT_MANAGEMENT_READ] })
  @IsArray()
  @IsNotEmpty({ each: true })
  permissions: PermissionEnum[];
}
