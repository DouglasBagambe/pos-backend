import { ConfigService, registerAs } from "@nestjs/config";

const toNumber = (v: any, def?: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

const toBool = (v: any, def = false) =>
  ["true", "1", "yes", "on"].includes(
    String(v ?? "")
      .trim()
      .toLowerCase(),
  ) || def;


const config = new ConfigService();


export const appConfig = registerAs("app", () => ({
  name: config.get<string>("APP_NAME", "BPOS Reports"),
  origins: (config.get<string>("ALLOWED_ORIGINS", "") ?? "").split(","),
  env: config.get<string>("NODE_ENV", "development"),
  debug: toBool(config.get<string>("DEBUG", "false")),
  port: toNumber(config.get<string>("PORT"), 8086),
  clusterInstances: toNumber(config.get<string>("CLUSTER_INSTANCES"), 2),
  logsDir: config.get<string>("LOGS_DIR", "logs"),
}));

export const jwtConfig = registerAs("jwt", () => ({
  secret: config.get<string>("JWT_SECRET", "secret"),
  issuer: config.get<string>("JWT_ISSUER", "BIITEEk"),
  expiresIn:
    config.get<string>("JWT_EXPIRES_IN") ||
    config.get<string>("JWT_EXPIRATION_TIME", "24h"),
  bcryptRounds: toNumber(config.get<string>("BCRYPT_SALT_ROUNDS"), 12),
}));

export const dbConfig = registerAs("db", () => ({
  seed: toBool(config.get<string>("SEED_DATABASE", "false")),
  host: config.get<string>("DB_HOST", "localhost"),
  port: toNumber(config.get<string>("DB_PORT"), 5432),
  user: config.get<string>("DB_USER", "postgres"),
  pass: config.get<string>("DB_PASS", ""),
  name: config.get<string>("DB_NAME", "bpos"),
  synchronize: toBool(config.get<string>("DB_SYNCHRONIZE", "false")),
  logging: toBool(config.get<string>("DB_LOGGING", "false")),
}));

export const redisConfig = registerAs("redis", () => ({
  host: config.get<string>("REDIS_HOST", "localhost"),
  port: toNumber(config.get<string>("REDIS_PORT"), 6379),
  password: config.get<string>("REDIS_PASSWORD", ""),
  url: config.get<string>("REDIS_PASSWORD")
    ? `redis://:${config.get<string>("REDIS_PASSWORD")}@${config.get<string>(
        "REDIS_HOST",
      )}:${config.get<string>("REDIS_PORT")}`
    : config.get<string>("REDIS_URL") ||
    `redis://${config.get<string>("REDIS_HOST")}:${config.get<string>("REDIS_PORT")}`,
}));

export const smtpConfig = registerAs("smtp", () => ({
  host: config.get<string>("SMTP_HOST", "localhost"),
  port: toNumber(config.get<string>("SMTP_PORT"), 587),
  username: config.get<string>("SMTP_USERNAME", ""),
  password: config.get<string>("SMTP_PASSWORD", ""),
  senderAddress: config.get<string>("SENDER_ADDRESS", "no_reply@localhost"),
  supportEmail: config.get<string>("SUPPORT_EMAIL", ""),
  fromEmail: config.get<string>("FROM_EMAIL", ""),
  emailGroup: config.get<string>("EMAIL_GROUP", ""),
}));

export const reportsConfig = registerAs("reports", () => ({
  defaultPageSize: toNumber(
    config.get<string>("REPORTS_DEFAULT_PAGE_SIZE"),
    50,
  ),
  maxPageSize: toNumber(config.get<string>("REPORTS_MAX_PAGE_SIZE"), 1000),
  exportMaxRecords: toNumber(
    config.get<string>("REPORTS_EXPORT_MAX_RECORDS"),
    100000,
  ),
  cacheTTL: toNumber(config.get<string>("REPORTS_CACHE_TTL"), 300),
  scheduling: {
    daily: toBool(config.get<string>("REPORTS_DAILY_ENABLED", "true")),
    weekly: toBool(config.get<string>("REPORTS_WEEKLY_ENABLED", "true")),
  },
  recipients: (config.get<string>("REPORTS_EMAIL_RECIPIENTS", "") ?? "").split(
    ",",
  ),
}));

export const websocketConfig = registerAs("websocket", () => ({
  port: toNumber(config.get<string>("WEBSOCKET_PORT"), 8089),
  allowedOrigins: (config.get<string>("ALLOWED_ORIGINS", "") ?? "").split(","),
  maxConnections: toNumber(
    config.get<string>("MAX_WEBSOCKET_CONNECTIONS"),
    1000,
  ),
  heartbeatTimeout: toNumber(config.get<string>("HEARTBEAT_TIMEOUT"), 60000),
  heartbeatInterval: toNumber(config.get<string>("HEARTBEAT_INTERVAL"), 30000),
  rateLimitWindow: toNumber(config.get<string>("RATE_LIMIT_WINDOW"), 60000),
  rateLimitMax: toNumber(config.get<string>("RATE_LIMIT_MAX"), 100),
}));


export const urlsConfig = registerAs("urls", () => ({
  frontend: config.get<string>("FRONTEND_URL", "http://localhost:5173"),
  backend: config.get<string>("BACKEND_URL", "http://localhost:8086"),
  help: config.get<string>("HELP_URL", "https://portal.biiteek.co.ug/help"),
}));


export const miscConfig = registerAs("misc", () => ({
  ldapApiService: config.get<string>(
    "LDAP_API_SERVICE",
    "http://localhost:8000/ldap-auth",
  ),
  auditLogRetentionDays: toNumber(
    config.get<string>("AUDIT_LOG_RETENTION_DAYS"),
    365,
  ),
}));


export const allConfigs = [
  appConfig,
  jwtConfig,
  dbConfig,
  redisConfig,
  smtpConfig,
  reportsConfig,
  websocketConfig,
  urlsConfig,
  miscConfig,
];
