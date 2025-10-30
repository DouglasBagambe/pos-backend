import { ApiProperty } from '@nestjs/swagger';

export class AuditStatisticsDto {
  @ApiProperty({ description: 'Total number of audit logs' })
  totalAuditLogs: number;

  @ApiProperty({ description: 'Number of audit logs created today' })
  todayAuditLogs: number;

  @ApiProperty({ description: 'Number of failed actions' })
  failedActions: number;

  @ApiProperty({
    description: 'Statistics by action type',
    type: 'object',
    additionalProperties: { type: 'number' },
  })
  byAction: Record<string, number>;

  @ApiProperty({
    description: 'Top users by activity',
    type: 'object',
    additionalProperties: { type: 'number' },
  })
  topUsers: Record<string, number>;
}