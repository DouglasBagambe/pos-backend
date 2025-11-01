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
  IsUrl,
  IsObject,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  MembershipStatus,
  TenantStatus,
  TenantType,
} from 'src/commons/shared/enums/tenants.enums';

// ──────────────────────────────
// TENANT CREATION
// ──────────────────────────────

export class CreateTenantDto {
  @ApiProperty({
    example: 'Biiteek Technologies',
    description: 'Display name of the tenant or company',
  })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({
    example: 'Biiteek Technologies Limited',
    description: 'Official registered name (if available)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  registeredName?: string;

  @ApiPropertyOptional({
    example: 'Cloud software provider and API integrator',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: TenantType, example: TenantType.BUSINESS })
  @IsOptional()
  @IsEnum(TenantType)
  type?: TenantType;

  @ApiPropertyOptional({
    example: 25,
    description: 'Maximum number of users allowed for this tenant',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @ApiPropertyOptional({
    example: 'biiteek.com',
    description: 'Tenant domain or unique subdomain',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  domain?: string;

  @ApiPropertyOptional({
    example: 'Technology',
    description: 'Industry or sector the tenant belongs to',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry?: string;

  @ApiPropertyOptional({ example: 'https://biiteek.com' })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({ example: 'Biiteek HQ, Kampala, Uganda' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    example: '1000254532',
    description: 'Tax Identification Number (TIN)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tin?: string;

  @ApiPropertyOptional({
    example: 'VAT-9837293',
    description: 'VAT registration number',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vrn?: string;

  @ApiPropertyOptional({
    example: ['verified', 'early-access'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({
    description: 'Tenant-specific settings and feature flags',
    example: {
      allowSelfRegistration: true,
      requireApproval: false,
      defaultRole: 'viewer',
      features: ['api_access', 'data_export'],
      branding: {
        logo: 'https://cdn.biiteek.com/logo.png',
        primaryColor: '#4B9CE2',
        secondaryColor: '#ffffff',
      },
    },
  })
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

  @ApiPropertyOptional({
    description: 'Additional metadata for integrations or billing systems',
    example: { region: 'East Africa', plan: 'Enterprise' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class UpdateTenantDto extends PartialType(CreateTenantDto) {}

// ──────────────────────────────
// TENANT FILTER
// ──────────────────────────────

export class FilterTenantDto {
  @ApiPropertyOptional({
    enum: TenantStatus,
    description: 'Filter by tenant status',
    example: TenantStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(TenantStatus)
  status?: TenantStatus;

  @ApiPropertyOptional({
    enum: TenantType,
    description: 'Filter by tenant type',
    example: TenantType.BUSINESS,
  })
  @IsOptional()
  @IsEnum(TenantType)
  type?: TenantType;

  @ApiPropertyOptional({
    example: 'biiteek',
    description: 'Search by name, registered name, or domain',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isVerified?: boolean;

  @ApiPropertyOptional({ example: 'Technology' })
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number = 10;
}

// ──────────────────────────────
// TENANT SUSPENSION
// ──────────────────────────────

export class SuspendTenantDto {
  @ApiProperty({
    example: 'Violation of terms of service',
    description: 'Reason for suspension (10–500 characters)',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason: string;
}

// ──────────────────────────────
// MEMBERSHIP MANAGEMENT
// ──────────────────────────────

export class AddMembershipDto {
  @ApiProperty({ example: '1e7a4d4c-90b7-4a5e-9b5d-62d8d3bbf2a0' })
  @IsUUID()
  userId: string;

  @ApiProperty({ example: 'af74b9d4-5830-4d1b-89ce-7390cfcbe8ad' })
  @IsUUID()
  tenantId: string;

  @ApiProperty({
    description: 'Assigned role IDs for the user in this tenant',
    example: [
      '2b8a3bfc-6547-42a1-92c1-2135cbf88941',
      '89e91d6b-2980-4c0d-b6f9-9f4e0b6c97aa',
    ],
  })
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds: string[];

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
    example: {
      canInvite: true,
      canRemove: false,
      canEdit: true,
      canViewReports: true,
      canManageBilling: false,
      customPermissions: ['EXPORT_REPORTS'],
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
    example: { addedBy: 'super-admin', assignedAt: '2025-10-31T08:00:00Z' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class UpdateMembershipDto {
  @ApiPropertyOptional({
    example: [
      '2b8a3bfc-6547-42a1-92c1-2135cbf88941',
      '89e91d6b-2980-4c0d-b6f9-9f4e0b6c97aa',
    ],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds?: string[];

  @ApiPropertyOptional({
    enum: MembershipStatus,
    example: MembershipStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;

  @ApiPropertyOptional({ example: 'Finance' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  department?: string;

  @ApiPropertyOptional({ example: 'Senior Accountant' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  jobTitle?: string;

  @ApiPropertyOptional({
    example: {
      canInvite: false,
      canRemove: true,
      canEdit: false,
      canViewReports: true,
      canManageBilling: true,
      customPermissions: ['INVOICE_APPROVE'],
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
    example: { updatedBy: 'tenant-admin', updatedAt: '2025-10-31T10:00:00Z' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

// ──────────────────────────────
// PAGINATED TENANT FILTER (for list endpoints)
// ──────────────────────────────

export class TenantFilterDto {
  @ApiPropertyOptional({ enum: TenantStatus, example: TenantStatus.ACTIVE })
  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus;

  @ApiPropertyOptional({ enum: TenantType, example: TenantType.BUSINESS })
  @IsEnum(TenantType)
  @IsOptional()
  type?: TenantType;

  @ApiPropertyOptional({
    example: 'biiteek',
    description: 'Search term for name/domain',
  })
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
