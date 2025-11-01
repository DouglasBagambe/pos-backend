import { ApiProperty } from '@nestjs/swagger';

class PermissionBasicDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  description?: string;
}

export class RoleResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  description?: string;

  @ApiProperty({ type: [PermissionBasicDto] })
  permissions: PermissionBasicDto[];
}

export class RoleStatsResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  description?: string;

  @ApiProperty()
  permissionCount: number;

  @ApiProperty()
  memberCount: number;

  @ApiProperty({ type: [PermissionBasicDto] })
  permissions: PermissionBasicDto[];
}
