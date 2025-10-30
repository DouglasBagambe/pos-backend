  import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { AlertStatus } from 'src/modules/alerts/entities/alert.entity';
  
  @Injectable()
  export class AlertStatusValidationPipe implements PipeTransform {
    private readonly validStatuses = Object.values(AlertStatus);
  
    transform(value: string): AlertStatus {
      if (!this.validStatuses.includes(value as AlertStatus)) {
        throw new BadRequestException(
          `Invalid alert status. Valid statuses are: ${this.validStatuses.join(', ')}`
        );
      }
      return value as AlertStatus;
    }
  }
  