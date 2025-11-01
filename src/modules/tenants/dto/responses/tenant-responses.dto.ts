import { ApiProperty } from '@nestjs/swagger';
import {
  TenantStatus,
  TenantType,
} from 'src/commons/shared/enums/tenants.enums';

export class TenantResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'Acme Corporation' })
  name: string;

  @ApiProperty({ example: 'Acme Corp Ltd', required: false })
  registeredName?: string;

  @ApiProperty({ example: 'Leading technology company', required: false })
  description?: string;

  @ApiProperty({ enum: TenantType, example: TenantType.BUSINESS })
  type: TenantType;

  @ApiProperty({ enum: TenantStatus, example: TenantStatus.ACTIVE })
  status: TenantStatus;

  @ApiProperty({ example: 10 })
  maxUsers: number;

  @ApiProperty({ example: 5 })
  currentUsers: number;

  @ApiProperty({ example: 'acme.example.com', required: false })
  domain?: string;

  @ApiProperty({ example: 'Technology', required: false })
  industry?: string;

  @ApiProperty({ example: 'https://acme.com', required: false })
  website?: string;

  @ApiProperty({ example: '123 Main St, City', required: false })
  address?: string;

  @ApiProperty({ example: 'TIN123456', required: false })
  tin?: string;

  @ApiProperty({ example: 'VRN789012', required: false })
  vrn?: string;

  @ApiProperty({ example: true })
  isVerified: boolean;

  @ApiProperty({ example: ['premium', 'verified'], type: [String] })
  tags: string[];

  @ApiProperty({
    example: {
      allowSelfRegistration: true,
      requireApproval: false,
      defaultRole: 'member',
    },
  })
  settings: Record<string, any>;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2024-01-15T00:00:00.000Z' })
  updatedAt: Date;
}

export class PaginatedTenantResponseDto {
  @ApiProperty({ type: [TenantResponseDto] })
  data: TenantResponseDto[];

  @ApiProperty({
    example: {
      total: 100,
      page: 1,
      limit: 10,
      totalPages: 10,
    },
  })
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class TenantStatisticsResponseDto {
  @ApiProperty({ example: 45 })
  totalMembers: number;

  @ApiProperty({ example: 100 })
  maxMembers: number;

  @ApiProperty({ example: 45 })
  utilization: number;

  @ApiProperty({ enum: TenantStatus })
  status: TenantStatus;

  @ApiProperty({ example: true })
  isVerified: boolean;

  @ApiProperty()
  createdAt: Date;
}
