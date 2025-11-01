import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { MembershipPermissionsEnum } from 'src/commons/shared/enums/tenants.enums';
import { MembershipRoleEnum } from 'src/commons/shared/enums/tenants.enums';

export class CreateRoleDto {
  @ApiProperty({ enum: MembershipRoleEnum })
  @IsEnum(MembershipRoleEnum)
  name: MembershipRoleEnum;

  @ApiProperty({
    example: 'Responsible for commission validation and reporting',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    enum: MembershipPermissionsEnum,
    isArray: true,
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsEnum(MembershipPermissionsEnum, { each: true })
  permissionIds?: MembershipPermissionsEnum[] | number[];
}

export class UpdateRoleDto {
  @ApiProperty({
    example: 'Responsible for commission validation and reporting',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    enum: MembershipPermissionsEnum,
    isArray: true,
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsEnum(MembershipPermissionsEnum, { each: true })
  permissionIds?: MembershipPermissionsEnum[] | number[];
}

export class AssignRoleDto {
  @ApiProperty()
  @IsUUID()
  memberId: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  roleIds: (MembershipRoleEnum | number)[];
}
