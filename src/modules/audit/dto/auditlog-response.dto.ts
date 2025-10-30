import { ApiProperty } from '@nestjs/swagger';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';

export class AuditLogResponseDto {
  @ApiProperty({ description: 'Unique identifier for the audit log' })
  id: string;

  @ApiProperty({ enum: AuditActionEnum, description: 'The action that was performed' })
  action: AuditActionEnum;

  @ApiProperty({ description: 'Type of entity that was affected' })
  entityType: string;

  @ApiProperty({ description: 'ID of the entity that was affected', nullable: true })
  entityId?: string;

  @ApiProperty({ description: 'Name of the entity that was affected', nullable: true })
  entityName?: string;

  @ApiProperty({ description: 'Description of what happened' })
  description: string;

  @ApiProperty({ description: 'User who performed the action' })
  performedBy: string;

  @ApiProperty({ description: 'When the action was performed' })
  timestamp: Date;

  @ApiProperty({ description: 'IP address of the user', nullable: true })
  ipAddress?: string;

  @ApiProperty({ description: 'User agent of the browser/client', nullable: true })
  userAgent?: string;

  @ApiProperty({ description: 'Session ID', nullable: true })
  sessionId?: string;

  @ApiProperty({ description: 'Request URL', nullable: true })
  requestUrl?: string;

  @ApiProperty({ description: 'HTTP method used', nullable: true })
  httpMethod?: string;

  @ApiProperty({ description: 'Old values before change', nullable: true })
  oldValues?: string;

  @ApiProperty({ description: 'New values after change', nullable: true })
  newValues?: string;

  @ApiProperty({ description: 'Whether the action was successful' })
  success: boolean;

  @ApiProperty({ description: 'Error message if action failed', nullable: true })
  errorMessage?: string;

  @ApiProperty({ description: 'Severity level of the event' })
  severity: string;

  @ApiProperty({ description: 'Module that generated the audit log' })
  module: string;

  @ApiProperty({ description: 'Additional data as JSON string', nullable: true })
  additionalData?: string;
}

