import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty } from 'class-validator';

export class ExportAuditLogsDto {
  @ApiProperty({ description: 'Start date for export (ISO string)' })
  @IsNotEmpty()
  @IsDateString()
  startDate: Date;

  @ApiProperty({ description: 'End date for export (ISO string)' })
  @IsNotEmpty()
  @IsDateString()
  endDate: Date;
}