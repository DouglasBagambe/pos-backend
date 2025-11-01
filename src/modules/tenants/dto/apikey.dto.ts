import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsDateString,
  MaxLength,
} from 'class-validator';

/**
 * DTO used to create a new API key for a tenant.
 * A tenant member (usually admin or developer) can create API keys for integrations.
 */
export class CreateApiKeyDto {
  @ApiProperty({
    example: 'Integration with CRM system',
    description: 'Human-friendly label for identifying this API key.',
  })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({
    example: '9c8fef1d-2b0a-4f8f-bb9b-3cf4f1e912ab',
    description: 'Tenant ID the API key belongs to.',
  })
  @IsUUID()
  tenantId: string;

  @ApiPropertyOptional({
    example: '2025-12-31T23:59:59.000Z',
    description: 'Optional expiration date (ISO 8601 format).',
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}

/**
 * DTO returned when an API key is created or listed.
 * Only the plain key (`key`) is returned once during creation.
 */
export class ApiKeyResponseDto {
  @ApiProperty({
    example: 'sk_live_abcd1234efgh5678ijkl',
    description:
      'The actual API key (returned only once upon creation). Store securely!',
  })
  key: string;

  @ApiProperty({
    example: 'c2d1b7c1-fd0e-4e90-87a9-fb6b920ad8cd',
    description: 'Unique ID of the API key record.',
  })
  id: string;

  @ApiProperty({
    example: 'Integration with CRM system',
    description: 'Label for identifying the API key.',
  })
  name: string;

  @ApiProperty({
    example: '9c8fef1d-2b0a-4f8f-bb9b-3cf4f1e912ab',
    description: 'Tenant ID associated with this API key.',
  })
  tenantId: string;

  @ApiProperty({
    example: '2025-10-31T09:00:00.000Z',
    description: 'Date and time when this key was created.',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    example: '2025-12-31T23:59:59.000Z',
    description: 'Optional expiration date of the key.',
  })
  expiresAt?: Date;
}

export class RevokeApiKeyDto {
  @ApiProperty({
    example: 'c2d1b7c1-fd0e-4e90-87a9-fb6b920ad8cd',
    description: 'ID of the API key to revoke.',
  })
  @IsUUID()
  id: string;

  @ApiPropertyOptional({
    example: 'Key compromised during testing.',
  })
  @IsOptional()
  @IsString()
  reason?: string;
}
