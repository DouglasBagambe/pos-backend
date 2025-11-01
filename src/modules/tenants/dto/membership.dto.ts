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

/**
 * Add or assign a user to a tenant.
 * Either use an existing userId OR provide user details to create a new user.
 */
export class AddMembershipDto {
  @ApiPropertyOptional({
    description:
      'Existing user ID to link to the tenant (skip if creating new user)',
    example: '72b1a1f1-2f84-46b9-9e24-56af453871a1',
  })
  @ValidateIf((o) => !o.email)
  @IsUUID()
  @IsOptional()
  userId?: string;

  @ApiPropertyOptional({
    description:
      'Email for new user creation (required if userId not provided)',
    example: 'newuser@example.com',
  })
  @ValidateIf((o) => !o.userId)
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ example: 'John' })
  @ValidateIf((o) => !o.userId)
  @IsString()
  @MaxLength(255)
  @IsOptional()
  firstname?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @ValidateIf((o) => !o.userId)
  @IsString()
  @MaxLength(255)
  @IsOptional()
  lastname?: string;

  @ApiPropertyOptional({ example: 'jdoe' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  username?: string;

  @ApiPropertyOptional({ example: '+256789123456' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phoneNumber?: string;

  @ApiProperty({
    description: 'Tenant ID where the user will be added',
    example: 'b7de34e6-25a9-49ad-b56b-c0b1c9b52f2a',
  })
  @IsUUID()
  tenantId: string;

  @ApiPropertyOptional({
    description: 'Assigned role IDs or enum values',
    example: [MembershipRoleEnum.FINANCE_MANAGER],
  })
  @IsArray()
  roleIds?: (MembershipRoleEnum | number)[];

  @ApiPropertyOptional({ example: 'Finance Department' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  department?: string;

  @ApiPropertyOptional({ example: 'Accountant' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  jobTitle?: string;

  @ApiPropertyOptional({
    description: 'Custom permissions for this membership',
    example: {
      canInvite: true,
      canRemove: false,
      canEdit: true,
      canViewReports: true,
      canManageBilling: false,
      customPermissions: ['export_data', 'view_audit_logs'],
    },
  })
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

  @ApiPropertyOptional({
    description: 'Additional structured metadata',
    example: { addedBy: 'tenant-admin', inviteSource: 'dashboard' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

/**
 * Update tenant membership details, roles, or permissions.
 */
export class UpdateMembershipDto {
  @ApiPropertyOptional({
    description: 'New role(s) assigned to this member',
    example: [MembershipRoleEnum.BRANCH_MANAGER],
  })
  @IsEnum(MembershipRoleEnum, { each: true })
  @IsOptional()
  roleIds?: MembershipRoleEnum[] | number[];

  @ApiPropertyOptional({
    description: 'New membership status',
    enum: MembershipStatus,
    example: MembershipStatus.ACTIVE,
  })
  @IsEnum(MembershipStatus)
  @IsOptional()
  status?: MembershipStatus;

  @ApiPropertyOptional({ example: 'Sales Department' })
  @IsString()
  @IsOptional()
  department?: string;

  @ApiPropertyOptional({ example: 'Regional Sales Manager' })
  @IsString()
  @IsOptional()
  jobTitle?: string;

  @ApiPropertyOptional({
    description: 'Updated permission object for this member',
    example: {
      canInvite: false,
      canEdit: true,
      canViewReports: true,
      customPermissions: ['view_invoices'],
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
    description: 'Optional metadata for auditing or tracking changes',
    example: { updatedBy: 'super-admin', updatedAt: '2025-10-31T10:00:00Z' },
  })
  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;
}

/**
 * Filtering options for tenant memberships.
 */
export class FilterMembershipDto {
  @ApiPropertyOptional({ example: 'tenant-uuid-123' })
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
    example: MembershipRoleEnum.GENERAL_USER,
  })
  @IsEnum(MembershipRoleEnum)
  @IsOptional()
  role?: MembershipRoleEnum;

  @ApiPropertyOptional({
    description: 'Filter by member status',
    enum: MembershipStatus,
    example: MembershipStatus.ACTIVE,
  })
  @IsEnum(MembershipStatus)
  @IsOptional()
  status?: MembershipStatus;

  @ApiPropertyOptional({
    example: false,
    description: 'Include inactive members',
  })
  @IsOptional()
  includeInactive?: boolean;

  @ApiPropertyOptional({ example: 'john', description: 'Search term' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  @IsOptional()
  limit?: number;
}

/**
 * Bulk add multiple users to a tenant.
 */
export class BulkAddMembershipsDto {
  @ApiProperty({
    description: 'Array of member payloads to be added',
    type: [AddMembershipDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AddMembershipDto)
  members: AddMembershipDto[];
}

/**
 * Update role for an existing tenant member.
 */
export class UpdateMembershipRoleEnumDto {
  @ApiProperty({
    description: 'New role for the tenant member',
    enum: MembershipRoleEnum,
    example: MembershipRoleEnum.BRANCH_MANAGER,
  })
  @IsEnum(MembershipRoleEnum)
  role: MembershipRoleEnum;
}

/**
 * Transfer tenant ownership to another user.
 */
export class TransferOwnershipDto {
  @ApiProperty({
    description: 'User ID of the new owner',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  newOwnerId: string;
}

/**
 * Invite a new user to a tenant by email.
 */
export class InviteMembershipDto {
  @ApiProperty({
    example: 'invitee@example.com',
    description: 'Email of the invited user',
  })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    enum: MembershipRoleEnum,
    example: MembershipRoleEnum.GENERAL_USER,
  })
  @IsEnum(MembershipRoleEnum)
  @IsOptional()
  role?: MembershipRoleEnum;

  @ApiPropertyOptional({ example: 'Jane' })
  @IsString()
  @IsOptional()
  firstname?: string;

  @ApiPropertyOptional({ example: 'Smith' })
  @IsString()
  @IsOptional()
  lastname?: string;

  @ApiPropertyOptional({ example: 'Engineering' })
  @IsString()
  @IsOptional()
  department?: string;

  @ApiPropertyOptional({ example: 'Software Engineer' })
  @IsString()
  @IsOptional()
  jobTitle?: string;
}

/**
 * Response DTO for membership listing.
 */
export class MembershipResponseDto {
  @ApiProperty()
  tenantId: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({ enum: MembershipRoleEnum })
  role: MembershipRoleEnum;

  @ApiProperty({ example: '2025-10-31T10:20:00Z' })
  addedAt: Date;

  @ApiPropertyOptional({ example: 'super-admin-uuid' })
  addedBy?: string;

  @ApiProperty({
    example: {
      id: 'user-uuid-1',
      email: 'member@example.com',
      firstname: 'John',
      lastname: 'Doe',
      status: 'ACTIVE',
      lastLoginAt: '2025-10-30T18:10:00Z',
    },
  })
  user: {
    id: string;
    email: string;
    firstname: string;
    lastname: string;
    status: string;
    lastLoginAt?: Date;
  };
}

/**
 * Result DTO for bulk add members API.
 */
export class BulkAddResultDto {
  @ApiProperty({ type: [MembershipResponseDto] })
  success: MembershipResponseDto[];

  @ApiProperty({
    example: [{ email: 'user@example.com', reason: 'Already a member' }],
  })
  failed: Array<{ email: string; reason: string }>;
}

/**
 * Bulk action DTO for activating/suspending/removing members.
 */
export class BulkMembershipActionDto {
  @ApiProperty({
    example: ['user-uuid-1', 'user-uuid-2'],
    description: 'Array of user IDs to act upon',
  })
  @IsArray()
  @IsUUID('4', { each: true })
  memberIds: string[];

  @ApiProperty({
    enum: ['activate', 'suspend', 'remove'],
    example: 'activate',
    description: 'Bulk action to apply',
  })
  @IsString()
  action: 'activate' | 'suspend' | 'remove';

  @ApiPropertyOptional({ example: 'Bulk suspension due to policy violation' })
  @IsString()
  @IsOptional()
  reason?: string;
}
