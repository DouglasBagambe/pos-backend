import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  MembershipPermissionsEnum,
  MembershipRoleEnum,
} from 'src/commons/shared/enums/tenants.enums';

/**
 * DTO for creating a new role under a tenant.
 */
export class CreateRoleDto {
  @ApiProperty({
    enum: MembershipRoleEnum,
    example: MembershipRoleEnum.ACCOUNTANT,
    description: 'System-defined role or custom role name',
  })
  @IsEnum(MembershipRoleEnum)
  name: MembershipRoleEnum;

  @ApiPropertyOptional({
    example: 'Handles tenant financial records and reconciliations',
    description: 'Short description for the role responsibilities',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    enum: MembershipPermissionsEnum,
    isArray: true,
    example: [
      MembershipPermissionsEnum.REPORT_EXPORT,
      MembershipPermissionsEnum.REPORT_GENERATE,
    ],
    description: 'List of permissions assigned to this role',
  })
  @IsOptional()
  @IsArray()
  @IsEnum(MembershipPermissionsEnum, { each: true })
  permissionIds?: MembershipPermissionsEnum[] | number[];
}

/**
 * DTO for updating an existing tenant role.
 */
export class UpdateRoleDto {
  @ApiPropertyOptional({
    example: 'Responsible for approving transactions and generating reports',
    description: 'Updated description for the role',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    enum: MembershipPermissionsEnum,
    isArray: true,
    example: [
      MembershipPermissionsEnum.SALES_MANAGE,
      MembershipPermissionsEnum.REPORT_EXPORT,
    ],
    description: 'Updated list of permissions for the role',
  })
  @IsOptional()
  @IsArray()
  @IsEnum(MembershipPermissionsEnum, { each: true })
  permissionIds?: MembershipPermissionsEnum[] | number[];
}

/**
 * DTO for assigning existing roles to a tenant member.
 */
export class AssignRoleDto {
  @ApiProperty({
    example: '6eae8ad8-563d-4c6f-812d-7271dfc7b4a2',
    description: 'UUID of the tenant member receiving roles',
  })
  @IsUUID()
  memberId: string;

  @ApiProperty({
    type: [String],
    example: [MembershipRoleEnum.AUDITOR, MembershipRoleEnum.ACCOUNTANT],
    description: 'Array of role IDs or enum values to assign to the member',
  })
  @IsArray()
  roleIds: (MembershipRoleEnum | number)[];
}
