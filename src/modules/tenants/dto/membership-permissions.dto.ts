import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  MaxLength,
  IsArray,
  ValidateNested,
  IsEnum,
  IsUUID,
} from 'class-validator';
import {
  MembershipPermissionsEnum,
  MembershipRoleEnum,
} from 'src/commons/shared/enums/tenants.enums';

export class CreatePermissionDto {
  @IsEnum(MembershipPermissionsEnum)
  name: MembershipPermissionsEnum;

  @IsOptional()
  @IsString()
  description?: string;
}
export class UpdatePermissionDto {
  @IsOptional()
  @IsString()
  description?: string;
}

export class SeedPermissionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePermissionDto)
  permissions: CreatePermissionDto[];
}

export class AssignPermissionsDto {
  @IsArray()
  @IsUUID('4', { each: true })
  permissionIds: MembershipPermissionsEnum[] | number[];
}

export class ManagePermissionsDto {
  @ApiProperty()
  @IsUUID()
  roleId: MembershipRoleEnum | number;

  @ApiProperty({ enum: MembershipPermissionsEnum, isArray: true })
  @IsArray()
  @IsEnum(MembershipPermissionsEnum, { each: true })
  permissionNames: MembershipPermissionsEnum[];
}
