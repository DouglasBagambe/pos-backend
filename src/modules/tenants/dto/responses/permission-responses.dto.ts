import { ApiProperty } from '@nestjs/swagger';

export class PermissionResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  description?: string;
}

export class GroupedPermissionsResponseDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: {
      type: 'array',
      items: { $ref: '#/components/schemas/PermissionResponseDto' }
    },
    example: {
      users: [
        { id: 1, name: 'users.create', description: 'Create users' },
        { id: 2, name: 'users.read', description: 'Read users' },
      ],
      finance: [
        { id: 10, name: 'finance.view', description: 'View finance' },
      ],
    },
  })
  permissions: Record<string, PermissionResponseDto[]>;
}
