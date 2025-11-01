import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsArray,
  ValidateNested,
  IsInt,
  Min,
  Max,
  IsUUID,
  ValidateIf,
  MaxLength,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  MembershipRoleEnum,
  MembershipStatus,
} from 'src/commons/shared/enums/tenants.enums';
import { UserRole } from 'src/commons/shared/enums/user.enums';

export class AddMembershipDto {
  // Either provide userId for existing user OR user details to create new user
  @ValidateIf((o) => !o.email)
  @IsUUID()
  @IsOptional()
  userId?: string;

  // User creation fields (required if userId not provided)
  @ValidateIf((o) => !o.userId)
  @IsEmail()
  @IsOptional()
  email?: string;

  @ValidateIf((o) => !o.userId)
  @IsString()
  @MaxLength(255)
  @IsOptional()
  firstname?: string;

  @ValidateIf((o) => !o.userId)
  @IsString()
  @MaxLength(255)
  @IsOptional()
  lastname?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phoneNumber?: string;

  // User role assignment (MEMBER or OWNER)

  // Tenant-specific fields
  @IsUUID()
  tenantId: string;

  @IsArray()
  roleIds?: (MembershipRoleEnum | number)[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  department?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  jobTitle?: string;

  @IsOptional()
  @IsObject()
  permissions?: {
    canInvite?: boolean;
    canRemove?: boolean;
    canEdit?: boolean;
    canViewReports?: boolean;
    canManageBilling?: boolean;
    customPermissions?: string[];
  };

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class UpdateMembershipDto {
  @ApiPropertyOptional({
    description: 'New role for the tenant member',
    example: MembershipRoleEnum.BRANCH_MANAGER,
  })
  @IsEnum(MembershipRoleEnum)
  @IsOptional()
  roleIds?: MembershipRoleEnum[] | number[];

  // status is optional
  @ApiPropertyOptional({
    description: 'New status for the tenant member',
    enum: MembershipStatus,
    example: MembershipStatus.ACTIVE,
  })
  @IsEnum(MembershipStatus)
  @IsOptional()
  status?: MembershipStatus;
  @ApiPropertyOptional({ example: 'Updated department' })
  @IsString()
  @IsOptional()
  department?: string;

  @ApiPropertyOptional({ example: 'Updated job title' })
  @IsString()
  @IsOptional()
  jobTitle?: string;

  @ApiPropertyOptional({
    description: 'Updated permissions for the tenant member',
    example: {
      canInvite: true,
      canRemove: false,
      canEdit: true,
      canViewReports: true,
      canManageBilling: false,
      customPermissions: ['export_data', 'access_api'],
    },
  })
  @IsObject()
  @IsOptional()
  permissions?: {
    canInvite?: boolean;
    canRemove?: boolean;
    canEdit?: boolean;
    canViewReports?: boolean;
    canManageBilling?: boolean;
    customPermissions?: string[];
  };

  @ApiPropertyOptional({
    description: 'Additional metadata for the membership',
    example: { department: 'Sales', region: 'North America' },
  })
  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;
}

export class FilterMembershipDto {
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({ example: 'Engineering' })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({
    description: 'Filter by role',
    enum: MembershipRoleEnum,
  })
  @IsEnum(MembershipRoleEnum)
  @IsOptional()
  role?: MembershipRoleEnum;

  // status is optional
  @ApiPropertyOptional({
    description: 'New status for the tenant member',
    enum: MembershipStatus,
    example: MembershipStatus.ACTIVE,
  })
  @IsEnum(MembershipStatus)
  @IsOptional()
  status?: MembershipStatus;

  @ApiPropertyOptional({
    description: 'Include inactive users',
    example: false,
  })
  @IsOptional()
  includeInactive?: boolean;

  @ApiPropertyOptional({
    description: 'Search term for filtering members',
    example: 'john',
  })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({
    description: 'Page number',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({
    description: 'Items per page',
    example: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  @IsOptional()
  limit?: number;
}

export class BulkAddMembershipsDto {
  @ApiProperty({
    description: 'Array of members to add',
    type: [AddMembershipDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AddMembershipDto)
  members: AddMembershipDto[];
}

export class UpdateMembershipRoleEnumDto {
  @ApiProperty({
    description: 'New role for the tenant member',
    enum: MembershipRoleEnum,
    example: MembershipRoleEnum.BRANCH_MANAGER,
  })
  @IsEnum(MembershipRoleEnum)
  role: MembershipRoleEnum;
}

export class TransferOwnershipDto {
  @ApiProperty({
    description: 'User ID of the new owner',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  newOwnerId: string;
}

export class InviteMembershipDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({
    enum: MembershipRoleEnum,
    default: MembershipRoleEnum.GENERAL_USER,
  })
  @IsEnum(MembershipRoleEnum)
  @IsOptional()
  role?: MembershipRoleEnum;

  @ApiPropertyOptional({ example: 'John' })
  @IsString()
  @IsOptional()
  firstname?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsString()
  @IsOptional()
  lastname?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  department?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  jobTitle?: string;
}

export class MembershipResponseDto {
  @ApiProperty()
  tenantId: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({ enum: MembershipRoleEnum })
  role: MembershipRoleEnum;

  @ApiProperty()
  addedAt: Date;

  @ApiPropertyOptional()
  addedBy?: string;

  @ApiProperty()
  user: {
    id: string;
    email: string;
    firstname: string;
    lastname: string;
    status: string;
    lastLoginAt?: Date;
  };
}

export class BulkAddResultDto {
  @ApiProperty({ type: [MembershipResponseDto] })
  success: MembershipResponseDto[];

  @ApiProperty({
    type: [Object],
    example: [{ email: 'user@example.com', reason: 'Already a member' }],
  })
  failed: Array<{ email: string; reason: string }>;
}

export class BulkMembershipActionDto {
  @ApiProperty({
    example: ['user-uuid-1', 'user-uuid-2'],
    description: 'User IDs',
  })
  @IsArray()
  @IsUUID('4', { each: true })
  memberIds: string[];

  @ApiProperty({ enum: ['activate', 'suspend', 'remove'], example: 'activate' })
  @IsString()
  action: 'activate' | 'suspend' | 'remove';

  @ApiPropertyOptional({ example: 'Bulk suspension due to policy' })
  @IsString()
  @IsOptional()
  reason?: string;
}
