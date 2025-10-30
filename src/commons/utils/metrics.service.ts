import { Injectable, Logger } from '@nestjs/common';

interface MetricData {
  name: string;
  value: number;
  tags?: Record<string, string>;
  timestamp?: Date;
}

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);
  private readonly metrics: MetricData[] = [];

  recordMetrics(service: string, data: any): void {
    const timestamp = new Date();

    Object.entries(data).forEach(([key, value]) => {
      if (typeof value === 'number') {
        this.metrics.push({
          name: `${service}.${key}`,
          value,
          tags: { service },
          timestamp,
        });
      }
    });

    // In production, send to monitoring service (Prometheus, DataDog, etc.)
    this.logger.debug(`Recorded metrics for ${service}:`, data);
  }

  getMetrics(): MetricData[] {
    return [...this.metrics];
  }

  clearMetrics(): void {
    this.metrics.length = 0;
  }
}
