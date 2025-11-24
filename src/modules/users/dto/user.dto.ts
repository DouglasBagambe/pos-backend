import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Transform, Type } from 'class-transformer';
import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsPhoneNumber,
  Length,
  MinLength,
  MaxLength,
  IsBoolean,
  IsInt,
  Min,
  Max,
  IsUUID,
  IsArray,
  Matches,
} from 'class-validator';
import {
  OtpMethod,
  UserStatus,
  AuthProvider,
  UserRole,
} from 'src/commons/shared/enums/user.enums';

// ==================== CREATE USER ====================
export class CreateUserDto {
  @ApiProperty({
    example: 'john.doe@company.com',
    description: 'User email address',
  })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'John', description: 'First name' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  firstname: string;

  @ApiProperty({ example: 'Doe', description: 'Last name' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  lastname: string;

  @ApiPropertyOptional({
    example: UserRole.ADMIN,
    description: 'Role assigned to the user',
  })
  @IsEnum(UserRole)
  @IsOptional()
  roles?: UserRole[];

  @ApiPropertyOptional({
    example: 'johndoe',
    description: 'Username (optional)',
  })
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(50)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'Username can only contain letters, numbers, underscore and dash',
  })
  username?: string;

  @ApiPropertyOptional({
    example: '+256700000000',
    description: 'Phone number',
  })
  @IsPhoneNumber(null)
  @IsOptional()
  phoneNumber?: string;

  @ApiPropertyOptional({
    enum: AuthProvider,
    description: 'Authentication provider',
  })
  @IsEnum(AuthProvider)
  @IsOptional()
  authProvider?: AuthProvider;

  password?: string; 

  @ApiPropertyOptional({
    example: 'user-uuid',
    description: 'ID of user who created this account',
  })
  @IsUUID()
  @IsOptional()
  createdBy?: string;
}

// ==================== UPDATE USER ====================
export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'John', description: 'First name' })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(255)
  firstname?: string;

  @ApiPropertyOptional({ example: 'Doe', description: 'Last name' })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(255)
  lastname?: string;

  @ApiPropertyOptional({ example: 'johndoe', description: 'Username' })
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(50)
  username?: string;

  @ApiPropertyOptional({
    example: '+256700000000',
    description: 'Phone number',
  })
  @IsPhoneNumber(null)
  @IsOptional()
  phoneNumber?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Enable OTP authentication',
  })
  @IsBoolean()
  @IsOptional()
  otpEnabled?: boolean;

  @ApiPropertyOptional({ enum: OtpMethod, description: 'OTP delivery method' })
  @IsEnum(OtpMethod)
  @IsOptional()
  otpMethod?: OtpMethod;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsOptional()
  metadata?: Record<string, any>;

  @ApiPropertyOptional({
    example: UserRole.ADMIN,
    description: 'Role assigned to the user',
  })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;

  updatedBy?: string; // Set internally
}

// ==================== SET PASSWORD ====================
export class SetPasswordDto {
  @ApiProperty({
    example: 'StrongP@ssw0rd!',
    description: 'New password (min 8 chars)',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  password: string;

  @ApiPropertyOptional({
    example: 'token-from-email',
    description: 'Password reset token (if resetting)',
  })
  @IsString()
  @IsOptional()
  token?: string;
}

// ==================== CHANGE PASSWORD ====================
export class ChangePasswordDto {
  @ApiProperty({ example: 'OldP@ssw0rd!', description: 'Current password' })
  @IsString()
  currentPassword: string;

  @ApiProperty({ example: 'NewP@ssw0rd!', description: 'New password' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  newPassword: string;
}

// ==================== APPROVE USER ====================
export class ApproveUserDto {
  @ApiPropertyOptional({
    example: 'Approved by manager',
    description: 'Approval notes',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;

  @ApiPropertyOptional({
    example: 'member',
    description: 'Initial role after approval',
  })
  @IsString()
  @IsOptional()
  initialRole?: string;
}

// ==================== SUSPEND USER ====================
export class SuspendUserDto {
  @ApiProperty({
    example: 'Violation of company policy',
    description: 'Reason for suspension (required)',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason: string;

  @ApiPropertyOptional({
    example: 30,
    description: 'Duration in days (optional)',
  })
  @IsInt()
  @Min(1)
  @Max(365)
  @IsOptional()
  durationDays?: number;
}

// ==================== LOCK USER ====================
export class LockUserDto {
  @ApiPropertyOptional({
    example: 30,
    description: 'Lock duration in minutes (default 30)',
  })
  @IsInt()
  @Min(1)
  @Max(10080) // Max 7 days
  @IsOptional()
  duration?: number;

  @ApiPropertyOptional({
    example: 'Multiple failed login attempts',
    description: 'Lock reason',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  reason?: string;
}

// ==================== ACTIVATE USER ====================
export class ActivateUserDto {
  @ApiPropertyOptional({
    example: 'Account verified and activated',
    description: 'Activation notes',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;
}

// ==================== ASSIGN ROLES ====================
export class AssignRolesDto {
  @ApiProperty({
    example: ['uuid-1', 'uuid-2'],
    description: 'Array of role IDs to assign',
  })
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds: string[];
}

// ==================== REVOKE ROLES ====================
export class RevokeRolesDto {
  @ApiProperty({
    example: ['uuid-1', 'uuid-2'],
    description: 'Array of role IDs to revoke',
  })
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds: string[];
}

// ==================== USER FILTERS ====================
export class UserFiltersDto {
  @ApiPropertyOptional({
    enum: UserStatus,
    description: 'Filter by user status',
  })
  @IsEnum(UserStatus)
  @IsOptional()
  status?: UserStatus;

  @ApiPropertyOptional({
    enum: AuthProvider,
    description: 'Filter by auth provider',
  })
  @IsEnum(AuthProvider)
  @IsOptional()
  authProvider?: string;

  @ApiPropertyOptional({
    example: 'john',
    description: 'Search by name, email or username',
  })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({
    example: 'tenant-id',
    description: 'Filter by tenant membership',
  })
  @IsString()
  @IsOptional()
  tenantId?: string;

  @ApiPropertyOptional({
    example: 'admin',
    description: 'Filter by role in tenant',
  })
  @IsString()
  @IsOptional()
  tenantRole?: string;

  @ApiPropertyOptional({
    example: 'Engineering',
    description: 'Filter by department',
  })
  @IsString()
  @IsOptional()
  department?: string;

  @ApiPropertyOptional({ example: true, description: 'Filter locked users' })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  isLocked?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Filter online users' })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  isOnline?: boolean;

  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Page number' })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({
    example: 20,
    minimum: 1,
    maximum: 100,
    description: 'Items per page',
  })
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  @IsOptional()
  limit?: number;

  @ApiPropertyOptional({ example: 'createdAt', description: 'Sort field' })
  @IsString()
  @IsOptional()
  sortBy?: string;

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'], description: 'Sort order' })
  @IsEnum(['ASC', 'DESC'])
  @IsOptional()
  sortOrder?: 'ASC' | 'DESC';
}

// ==================== BULK USER ACTIONS ====================
export class BulkUserActionDto {
  @ApiProperty({
    example: ['uuid-1', 'uuid-2'],
    description: 'User IDs to perform action on',
  })
  @IsArray()
  @IsUUID('4', { each: true })
  userIds: string[];

  @ApiProperty({
    enum: ['approve', 'suspend', 'activate', 'lock', 'unlock', 'delete'],
    example: 'approve',
    description: 'Action to perform',
  })
  @IsEnum(['approve', 'suspend', 'activate', 'lock', 'unlock', 'delete'])
  action: 'approve' | 'suspend' | 'activate' | 'lock' | 'unlock' | 'delete';

  @ApiPropertyOptional({
    example: 'Bulk action reason',
    description: 'Reason for bulk action',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  reason?: string;
}

// ==================== REQUEST PASSWORD RESET ====================
export class RequestPasswordResetDto {
  @ApiProperty({ example: 'user@company.com', description: 'Email address' })
  @IsEmail()
  email: string;
}

// ==================== VERIFY EMAIL ====================
export class VerifyEmailDto {
  @ApiProperty({
    example: 'verification-token',
    description: 'Email verification token',
  })
  @IsString()
  token: string;
}

// ==================== UPDATE MFA SETTINGS ====================
export class UpdateMfaDto {
  @ApiProperty({ example: true, description: 'Enable or disable MFA' })
  @IsBoolean()
  mfaEnabled: boolean;

  @ApiPropertyOptional({
    enum: OtpMethod,
    description: 'MFA method (if enabling)',
  })
  @IsEnum(OtpMethod)
  @IsOptional()
  method?: OtpMethod;
}

// ==================== VERIFY MFA ====================
export class VerifyMfaDto {
  @ApiProperty({ example: '123456', description: '6-digit MFA code' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'MFA code must be 6 digits' })
  code: string;
}

// ==================== UPDATE USER LOCATION ====================
export class UpdateLocationDto {
  @ApiPropertyOptional({ example: 'Uganda', description: 'Country name' })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiPropertyOptional({ example: 'Kampala', description: 'City name' })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional({ example: 0.3476, description: 'Latitude' })
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 32.5825, description: 'Longitude' })
  @IsOptional()
  longitude?: number;
}

// ==================== EXPORT USERS ====================
export class ExportUsersDto {
  @ApiPropertyOptional({
    enum: ['csv', 'excel', 'pdf'],
    description: 'Export format',
  })
  @IsEnum(['csv', 'excel', 'pdf'])
  @IsOptional()
  format?: 'csv' | 'excel' | 'pdf';

  @ApiPropertyOptional({
    description: 'Filter criteria (same as UserFiltersDto)',
  })
  @IsOptional()
  filters?: UserFiltersDto;

  @ApiPropertyOptional({
    example: ['id', 'email', 'firstname'],
    description: 'Fields to include',
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  fields?: string[];
}

// ==================== USER ACTIVITY ====================
export class UserActivityDto {
  @ApiPropertyOptional({
    example: '2025-01-01',
    description: 'Start date (ISO format)',
  })
  @IsString()
  @IsOptional()
  startDate?: string;

  @ApiPropertyOptional({
    example: '2025-12-31',
    description: 'End date (ISO format)',
  })
  @IsString()
  @IsOptional()
  endDate?: string;

  @ApiPropertyOptional({
    example: 'login',
    description: 'Activity type filter',
  })
  @IsString()
  @IsOptional()
  activityType?: string;
}

// ==================== RESPONSE DTOs (for documentation) ====================

export class UserTenantDto {
  @ApiProperty({ example: 'tenant-id' })
  tenantId: string;

  @ApiProperty({ example: 'Acme Corporation' })
  tenantName: string;

  @ApiProperty({ example: 'admin' })
  role: string;

  @ApiProperty({ example: 'active' })
  status: string;

  @ApiPropertyOptional({ example: 'Engineering' })
  department?: string;

  @ApiPropertyOptional({ example: 'Software Developer' })
  jobTitle?: string;

  @ApiProperty({ example: '2025-01-15T10:00:00Z' })
  joinedAt: Date;
}

export class UserResponseDto {
  @Expose()
  @ApiProperty({ example: 'uuid' })
  id: string;

  @Expose()
  @ApiProperty({ example: 'john.doe@company.com' })
  email: string;

  @Expose()
  @ApiProperty({ example: 'John' })
  firstname: string;

  @Expose()
  @ApiProperty({ example: 'Doe' })
  lastname: string;

  @Expose()
  @Transform(({ obj }) => `${obj.firstname} ${obj.lastname}`)
  fullName: string;

  @Expose()
  @ApiPropertyOptional({ example: 'johndoe' })
  username?: string;

  @ApiPropertyOptional({ example: '+256700000000' })
  @Expose()
  phoneNumber?: string;

  @ApiProperty({ enum: UserStatus, example: 'active' })
  @Expose()
  status: UserStatus;

  @ApiProperty({ enum: AuthProvider, example: AuthProvider.LOCAL })
  @Expose()
  authProvider: string;

  @ApiProperty({ example: false })
  @Expose()
  isLocked: boolean;

  @ApiProperty({ example: false })
  isOnline: boolean;

  @ApiPropertyOptional({ example: '2025-10-30T10:00:00Z' })
  @Expose()
  lastLoginAt?: Date;

  @ApiProperty({ example: '2025-01-15T10:00:00Z' })
  @Expose()
  createdAt: Date;

  @ApiProperty({ example: '2025-10-31T10:00:00Z' })
  updatedAt: Date;

  @ApiPropertyOptional({ type: [UserTenantDto] })
  @Expose()
  tenants?: UserTenantDto[];

  @ApiPropertyOptional({ type: [String], example: ['ADMIN', 'MANAGER'] })
  @Expose()
  roles?: string[];

  @ApiProperty({ example: true })
  @Expose()
  totpEnabled: boolean;

  @ApiProperty({ example: true })
  @Expose()
  totpVerified: boolean;
}

export class UserListResponseDto {
  @ApiProperty({ type: [UserResponseDto] })
  users: UserResponseDto[];

  @ApiProperty({ example: 100 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 5 })
  totalPages: number;
}

export class BulkActionResponseDto {
  @ApiProperty({ example: 10, description: 'Number of successful operations' })
  success: number;

  @ApiProperty({ example: 2, description: 'Number of failed operations' })
  failed: number;

  @ApiPropertyOptional({ type: [String], example: ['uuid-1', 'uuid-2'] })
  failedIds?: string[];

  @ApiProperty({ example: 'Bulk action completed' })
  message: string;
}
