import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsArray,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsUUID,
  MinLength,
  MaxLength,
  IsEmail,
  IsObject,
  IsUrl,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  MembershipRoleEnum,
  MembershipStatus,
} from 'src/commons/shared/enums/tenants.enums';
import {
  TenantStatus,
  TenantType,
} from 'src/commons/shared/enums/tenants.enums';

export class CreateTenantDto {
  @IsString()
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  registeredName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(TenantType)
  type?: TenantType;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  domain?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  website?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  tin?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  vrn?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsObject()
  settings?: {
    allowSelfRegistration?: boolean;
    requireApproval?: boolean;
    defaultRole?: string;
    features?: string[];
    branding?: {
      logo?: string;
      primaryColor?: string;
      secondaryColor?: string;
    };
  };

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class UpdateTenantDto extends PartialType(CreateTenantDto) {}

export class FilterTenantDto {
  @IsOptional()
  @IsEnum(TenantStatus)
  status?: TenantStatus;

  @IsOptional()
  @IsEnum(TenantType)
  type?: TenantType;

  @IsOptional()
  @IsString()
  search?: string; // Search in name, registeredName, domain

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isVerified?: boolean;

  @IsOptional()
  @IsString()
  industry?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number = 10;
}

export class SuspendTenantDto {
  @ApiProperty({ example: 'Violation of terms of service' })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason: string;
}
export class AddMembershipDto {
  @IsUUID()
  userId: string;

  @IsUUID()
  tenantId: string;

  @IsArray()
  @IsUUID('4', { each: true })
  roleIds: string[];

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
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds?: string[];

  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;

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

export class TenantFilterDto {
  @ApiPropertyOptional({ enum: TenantStatus })
  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus;

  @ApiPropertyOptional({ enum: TenantType })
  @IsEnum(TenantType)
  @IsOptional()
  type?: TenantType;

  @ApiPropertyOptional({ example: 'technology' })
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
