import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsEnum,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  MembershipPermissionsEnum,
  MembershipRoleEnum,
} from 'src/commons/shared/enums/tenants.enums';

/**
 * DTO for creating a new permission.
 */
export class CreatePermissionDto {
  @ApiProperty({
    enum: MembershipPermissionsEnum,
    example: MembershipPermissionsEnum.SALES_CREATE,
    description: 'Unique system-level permission name',
  })
  @IsEnum(MembershipPermissionsEnum)
  name: MembershipPermissionsEnum;

  @ApiPropertyOptional({
    example: 'Allows access to tenant financial management features',
    description: 'Human-readable description of the permission',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

/**
 * DTO for updating an existing permission.
 */
export class UpdatePermissionDto {
  @ApiPropertyOptional({
    example: 'Grants access to view and manage financial transactions',
    description: 'Updated permission description',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

/**
 * DTO for seeding multiple permissions (e.g., during setup).
 */
export class SeedPermissionsDto {
  @ApiProperty({
    type: [CreatePermissionDto],
    description: 'Array of permission definitions to seed',
    example: [
      {
        name: 'finance_manage',
        description: 'Allows managing all tenant financial operations',
      },
      {
        name: 'reports_view',
        description: 'Grants permission to view tenant-wide reports',
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePermissionDto)
  permissions: CreatePermissionDto[];
}

/**
 * DTO for assigning existing permissions to a role.
 */
export class AssignPermissionsDto {
  @ApiProperty({
    type: [String],
    enum: MembershipPermissionsEnum,
    example: [
      MembershipPermissionsEnum.CUSTOMER_FEEDBACK,
      MembershipPermissionsEnum.CUSTOMER_TICKETS,
    ],
    description: 'List of permission identifiers to assign',
  })
  @IsArray()
  @IsEnum(MembershipPermissionsEnum, { each: true })
  permissionIds: MembershipPermissionsEnum[] | number[];
}

/**
 * DTO for managing (adding/removing) permissions for a specific role.
 */
export class ManagePermissionsDto {
  @ApiProperty({
    example: '8f19c9f4-62f1-4a9a-93c4-f9b5b9b4d72b',
    description: 'UUID or enum representing the role',
  })
  @IsUUID()
  roleId: MembershipRoleEnum | number;

  @ApiProperty({
    enum: MembershipPermissionsEnum,
    isArray: true,
    example: [
      MembershipPermissionsEnum.DELIVERY_UPDATE,
      MembershipPermissionsEnum.COMPLIANCE_REVIEW,
    ],
    description: 'Array of permission names to assign or remove from the role',
  })
  @IsArray()
  @IsEnum(MembershipPermissionsEnum, { each: true })
  permissionNames: MembershipPermissionsEnum[];
}
