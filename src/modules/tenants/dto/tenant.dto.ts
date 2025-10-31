import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsEnum,
  IsUUID,
  MinLength,
  MaxLength,
} from "class-validator";
import { TenantMemberRole } from "src/commons/shared/enums/users.enum";

export class CreateTenantDto {
  @ApiProperty({
    description: "Tenant name (will be converted to ID)",
    example: "Platform Tenant",
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(64)
  name: string;

  @ApiPropertyOptional({
    description: "Tenant description",
    example: "Manages platform infrastructure",
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiProperty({
    description: "User ID of the tenant leader",
    example: "123e4567-e89b-12d3-a456-426614174000",
  })
  @IsUUID()
  @IsNotEmpty()
  createdBy?: string;

  @ApiPropertyOptional({
    description: "Tenant tags",
    example: ["engineering", "platform"],
  })
  @IsArray()
  @IsOptional()
  tags?: string[];
}

export class UpdateTenantDto {
  @ApiPropertyOptional({ description: "Tenant name" })
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(64)
  name?: string;

  @ApiPropertyOptional({ description: "Tenant description" })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: "Tenant tags" })
  @IsArray()
  @IsOptional()
  tags?: string[];
}

export class AddMemberDto {
  @ApiProperty({
    description: "User ID to add",
    example: "123e4567-e89b-12d3-a456-426614174000",
  })
  @IsUUID()
  @IsNotEmpty()
  user_id: string;

  @ApiProperty({
    description: "Member role",
    enum: TenantMemberRole,
    example: TenantMemberRole.MEMBER,
  })
  @IsEnum(TenantMemberRole)
  @IsNotEmpty()
  role: TenantMemberRole;
}

export class TenantResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  memberCount: number;

  @ApiProperty()
  tags: string[];
}
