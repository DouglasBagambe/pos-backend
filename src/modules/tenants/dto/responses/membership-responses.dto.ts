import { ApiProperty } from '@nestjs/swagger';
import { MembershipStatus } from 'src/commons/shared/enums/tenants.enums';

class UserBasicInfoDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  firstname: string;

  @ApiProperty()
  lastname: string;

  @ApiProperty({ required: false })
  username?: string;
}

class TenantBasicInfoDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  domain?: string;
}

class RoleBasicInfoDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  description?: string;
}

export class MembershipResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  tenantId: string;

  @ApiProperty({ type: UserBasicInfoDto })
  user: UserBasicInfoDto;

  @ApiProperty({ type: TenantBasicInfoDto })
  tenant: TenantBasicInfoDto;

  @ApiProperty({ type: [RoleBasicInfoDto] })
  roles: RoleBasicInfoDto[];

  @ApiProperty({ enum: MembershipStatus })
  status: MembershipStatus;

  @ApiProperty({ required: false })
  department?: string;

  @ApiProperty({ required: false })
  jobTitle?: string;

  @ApiProperty({ example: true })
  isOwner: boolean;

  @ApiProperty({ required: false })
  lastAccessedAt?: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class PaginatedMembershipResponseDto {
  @ApiProperty({ type: [MembershipResponseDto] })
  data: MembershipResponseDto[];

  @ApiProperty({
    example: {
      total: 50,
      page: 1,
      limit: 10,
      totalPages: 5,
    },
  })
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class MemberPermissionsResponseDto {
  @ApiProperty({ type: [String], example: ['users.read', 'reports.view'] })
  permissions: string[];
}
