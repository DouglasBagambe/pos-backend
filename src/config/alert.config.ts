import { registerAs } from '@nestjs/config';

export default registerAs('alert', () => ({
  // Alert processing settings
  batchSize: parseInt(process.env.ALERT_BATCH_SIZE) || 100,
  processingInterval: parseInt(process.env.ALERT_PROCESSING_INTERVAL) || 30000, // 30 seconds
  
  // Thresholds
  overdueThresholdHours: parseInt(process.env.ALERT_OVERDUE_THRESHOLD_HOURS) || 72,
  highSeverityResponseTimeHours: parseInt(process.env.HIGH_SEVERITY_RESPONSE_TIME_HOURS) || 2,
  criticalSeverityResponseTimeHours: parseInt(process.env.CRITICAL_SEVERITY_RESPONSE_TIME_HOURS) || 1,
  
  // Notification settings
  notifications: {
    enabled: process.env.ALERT_NOTIFICATIONS_ENABLED === 'true',
    emailEnabled: process.env.ALERT_EMAIL_NOTIFICATIONS_ENABLED !== 'false',
    smsEnabled: process.env.ALERT_SMS_NOTIFICATIONS_ENABLED === 'true',
    slackEnabled: process.env.ALERT_SLACK_NOTIFICATIONS_ENABLED === 'true',
  },
  
  // Performance monitoring
  performance: {
    monitoringEnabled: process.env.ALERT_PERFORMANCE_MONITORING_ENABLED !== 'false',
    maxResolutionTimeHours: parseInt(process.env.MAX_RESOLUTION_TIME_HOURS) || 48,
    maxFalsePositiveRate: parseFloat(process.env.MAX_FALSE_POSITIVE_RATE) || 20,
    maxOverdueAlerts: parseInt(process.env.MAX_OVERDUE_ALERTS) || 10,
  },
  
  // Export settings
  export: {
    maxRecords: parseInt(process.env.ALERT_EXPORT_MAX_RECORDS) || 10000,
    allowedFormats: (process.env.ALERT_EXPORT_FORMATS || 'csv,xlsx,json').split(','),
  },
}));