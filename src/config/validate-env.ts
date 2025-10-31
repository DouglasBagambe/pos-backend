import { plainToInstance } from "class-transformer";
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  validateSync,
  Matches,
  IsUrl,
} from "class-validator";

enum NodeEnv {
  DEVELOPMENT = "development",
  PRODUCTION = "production",
  STAGING = "staging",
  TEST = "test",
}

export class EnvironmentVariables {
  // ====== Core App ======
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv;

  @IsString()
  APP_NAME: string;

  @IsBoolean()
  DEBUG: boolean;

  @IsNumber()
  PORT: number;

  @IsOptional()
  @IsNumber()
  WEBSOCKET_PORT?: number;

  @IsOptional()
  @IsNumber()
  CLUSTER_INSTANCES?: number;

  // ====== JWT / Security ======
  @IsString()
  JWT_SECRET: string;

  @IsString()
  JWT_ISSUER: string;

  @IsString()
  JWT_EXPIRATION_TIME: string;

  @IsOptional()
  @IsNumber()
  BCRYPT_SALT_ROUNDS?: number;

  // ====== Database ======
  @IsString()
  DB_HOST: string;

  @IsString()
  DB_USER: string;

  @IsString()
  DB_PASS: string;

  @IsString()
  DB_NAME: string;

  @IsOptional()
  @IsNumber()
  DB_PORT?: number;

  @IsOptional()
  @IsBoolean()
  SEED_DATABASE?: boolean;

  @IsOptional()
  @IsBoolean()
  DB_SYNCHRONIZE?: boolean;

  @IsOptional()
  @IsBoolean()
  DB_LOGGING?: boolean;

  // ====== Redis ======
  @IsOptional()
  @IsString()
  REDIS_HOST?: string;

  @IsOptional()
  @IsNumber()
  REDIS_PORT?: number;

  @IsOptional()
  @IsString()
  REDIS_PASSWORD?: string;

  // ====== Alert Settings ======
  @IsOptional()
  @IsNumber()
  ALERT_BATCH_SIZE?: number;

  @IsOptional()
  @IsNumber()
  ALERT_PROCESSING_INTERVAL?: number;

  @IsOptional()
  @IsNumber()
  ALERT_OVERDUE_THRESHOLD_HOURS?: number;

  @IsOptional()
  @IsNumber()
  HIGH_SEVERITY_RESPONSE_TIME_HOURS?: number;

  @IsOptional()
  @IsNumber()
  CRITICAL_SEVERITY_RESPONSE_TIME_HOURS?: number;

  @IsOptional()
  @IsBoolean()
  ALERT_NOTIFICATIONS_ENABLED?: boolean;

  @IsOptional()
  @IsBoolean()
  ALERT_EMAIL_NOTIFICATIONS_ENABLED?: boolean;

  @IsOptional()
  @IsBoolean()
  ALERT_SMS_NOTIFICATIONS_ENABLED?: boolean;

  @IsOptional()
  @IsBoolean()
  ALERT_SLACK_NOTIFICATIONS_ENABLED?: boolean;

  // ====== Export / Reports ======
  @IsOptional()
  @IsString()
  EXPORTS_PATH?: string;

  @IsOptional()
  @IsNumber()
  EXPORT_EXPIRATION_DAYS?: number;

  @IsOptional()
  @IsNumber()
  ALERT_EXPORT_MAX_RECORDS?: number;

  @IsOptional()
  @IsString()
  ALERT_EXPORT_FORMATS?: string;

  // ====== URLs ======
  @IsOptional()
  @IsUrl({}, { message: "FRONTEND_URL must be a valid URL" })
  FRONTEND_URL?: string;

  @IsOptional()
  @IsUrl({}, { message: "BACKEND_URL must be a valid URL" })
  BACKEND_URL?: string;

  @IsOptional()
  @IsUrl({}, { message: "HELP_URL must be a valid URL" })
  HELP_URL?: string;

  // ====== Email / SMTP ======
  @IsOptional()
  @IsString()
  SMTP_HOST?: string;

  @IsOptional()
  @IsNumber()
  SMTP_PORT?: number;

  @IsOptional()
  @IsString()
  SMTP_USERNAME?: string;

  @IsOptional()
  @IsString()
  SMTP_PASSWORD?: string;

  @IsOptional()
  @IsEmail({}, { message: "SUPPORT_EMAIL must be a valid email address" })
  SUPPORT_EMAIL?: string;

  @IsOptional()
  @IsEmail({}, { message: "FROM_EMAIL must be a valid email address" })
  FROM_EMAIL?: string;

  @IsOptional()
  @IsString()
  EMAIL_GROUP?: string;

  // ====== Reports ======
  @IsOptional()
  @IsNumber()
  REPORTS_DEFAULT_PAGE_SIZE?: number;

  @IsOptional()
  @IsNumber()
  REPORTS_MAX_PAGE_SIZE?: number;

  @IsOptional()
  @IsNumber()
  REPORTS_EXPORT_MAX_RECORDS?: number;

  @IsOptional()
  @IsNumber()
  REPORTS_CACHE_TTL?: number;

  @IsOptional()
  @IsBoolean()
  REPORTS_DAILY_ENABLED?: boolean;

  @IsOptional()
  @IsBoolean()
  REPORTS_WEEKLY_ENABLED?: boolean;

  @IsOptional()
  @IsString()
  REPORTS_EMAIL_RECIPIENTS?: string;

  // ====== WebSocket ======
  @IsOptional()
  @IsString()
  ALLOWED_ORIGINS?: string;

  @IsOptional()
  @IsNumber()
  MAX_WEBSOCKET_CONNECTIONS?: number;

  @IsOptional()
  @IsNumber()
  HEARTBEAT_TIMEOUT?: number;

  @IsOptional()
  @IsNumber()
  HEARTBEAT_INTERVAL?: number;

  @IsOptional()
  @IsNumber()
  RATE_LIMIT_WINDOW?: number;

  @IsOptional()
  @IsNumber()
  RATE_LIMIT_MAX?: number;

  // ====== Miscellaneous ======
  @IsOptional()
  @IsString()
  LDAP_API_SERVICE?: string;

  @IsOptional()
  @IsNumber()
  AUDIT_LOG_RETENTION_DAYS?: number;
}

// ✅ Validation function
export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    console.error(
      "❌ Invalid environment configuration:\n",
      errors
        .map(
          (err) =>
            `${err.property}: ${Object.values(err.constraints).join(", ")}`,
        )
        .join("\n"),
    );
    throw new Error("Environment validation failed. Check .env variables.");
  }

  return validatedConfig;
}
