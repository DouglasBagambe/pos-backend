import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsArray,
  ValidateNested,
  IsInt,
  Min,
  Max,
} from "class-validator";
import { Type } from "class-transformer";
import { TenantMemberRole } from "src/commons/shared/enums/users.enum";

export class AddTenantMemberDto {
  @ApiProperty({
    description: "Email address of the user to add",
    example: "john.doe@example.com",
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: "Role to assign to the tenant member",
    enum: TenantMemberRole,
    example: TenantMemberRole.MEMBER,
  })
  @IsEnum(TenantMemberRole)
  role: TenantMemberRole;
}

export class BulkAddMembersDto {
  @ApiProperty({
    description: "Array of members to add",
    type: [AddTenantMemberDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AddTenantMemberDto)
  members: AddTenantMemberDto[];
}

export class UpdateMemberRoleDto {
  @ApiProperty({
    description: "New role for the tenant member",
    enum: TenantMemberRole,
    example: TenantMemberRole.ADMIN,
  })
  @IsEnum(TenantMemberRole)
  role: TenantMemberRole;
}

export class TransferOwnershipDto {
  @ApiProperty({
    description: "User ID of the new owner",
    example: "123e4567-e89b-12d3-a456-426614174000",
  })
  @IsString()
  newOwnerId: string;
}

export class TenantMemberFiltersDto {
  @ApiPropertyOptional({
    description: "Filter by role",
    enum: TenantMemberRole,
  })
  @IsEnum(TenantMemberRole)
  @IsOptional()
  role?: TenantMemberRole;

  @ApiPropertyOptional({
    description: "Include inactive users",
    example: false,
  })
  @IsOptional()
  includeInactive?: boolean;

  @ApiPropertyOptional({
    description: "Search term for filtering members",
    example: "john",
  })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({
    description: "Page number",
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({
    description: "Items per page",
    example: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  @IsOptional()
  limit?: number;
}

export class TenantMemberResponseDto {
  @ApiProperty()
  tenantId: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({ enum: TenantMemberRole })
  role: TenantMemberRole;

  @ApiProperty()
  addedAt: Date;

  @ApiPropertyOptional()
  addedBy?: string;

  @ApiProperty()
  user: {
    id: string;
    email: string;
    firstname: string;
    lastname: string;
    status: string;
    lastLoginAt?: Date;
  };
}

export class BulkAddResultDto {
  @ApiProperty({ type: [TenantMemberResponseDto] })
  success: TenantMemberResponseDto[];

  @ApiProperty({
    type: [Object],
    example: [{ email: "user@example.com", reason: "Already a member" }],
  })
  failed: Array<{ email: string; reason: string }>;
}
