import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  ForbiddenException,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { logger } from 'src/commons/utils/winston-logger';
import { UserRole } from '../shared/enums/user.enums';
import { jsonPreview } from '../utils/json-preview';

type AnyObj = Record<string, any>;

const isProd = process.env.NODE_ENV === 'production';
const LOG_SAMPLE_RATE = Math.min(
  1,
  Math.max(0, Number(process.env.LOG_SAMPLE_RATE ?? 1)),
);
const LOG_MAX_REQ = Number(process.env.LOG_MAX_REQ ?? 1000);
const LOG_MAX_RES = Number(process.env.LOG_MAX_RES ?? 500);
const READONLY_ROLES = new Set<string>(
  (process.env.READONLY_ROLES ?? `${UserRole.FINANCE_AUDIT},${UserRole.MEMBER}`)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

const levelEnabled = (level: 'info' | 'warn' | 'error') =>
  typeof (logger as any).isLevelEnabled === 'function'
    ? (logger as any).isLevelEnabled(level)
    : true;

const logBoth = {
  info: (obj: AnyObj) => {
    logger.info(obj);
    if (!isProd) console.log(JSON.stringify(obj));
  },
  warn: (obj: AnyObj) => {
    logger.warn(obj);
    if (!isProd) console.warn(JSON.stringify(obj));
  },
  error: (obj: AnyObj) => {
    logger.error(obj);
    if (!isProd) console.error(JSON.stringify(obj));
  },
};

function logPlain(
  label: 'Request' | 'Response' | 'Error',
  data: Record<string, any>,
  level: 'info' | 'warn' | 'error' = 'info',
) {
  const ts = new Date().toISOString();
  const logStr = `${ts} [${level.toUpperCase()}] ${label}:\n${JSON.stringify(data, null, 2)}`;
  if (level === 'info') {
    logger.info(logStr);
    if (!isProd) console.log(logStr);
  } else if (level === 'warn') {
    logger.warn(logStr);
    if (!isProd) console.warn(logStr);
  } else {
    logger.error(logStr);
    if (!isProd) console.error(logStr);
  }
}

function shouldSample(): boolean {
  if (LOG_SAMPLE_RATE >= 1) return true;
  return Math.random() < LOG_SAMPLE_RATE;
}

function safeJson(obj: any, fallback = '{}'): string {
  try {
    return JSON.stringify(obj);
  } catch {
    return fallback;
  }
}

function sanitize(obj: any, sensitive: string[]): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map((v) => sanitize(v, sensitive));
  const out: AnyObj = {};
  for (const [k, v] of Object.entries(obj)) {
    if (sensitive.includes(k)) out[k] = '[FILTERED]';
    else if (v && typeof v === 'object') out[k] = sanitize(v, sensitive);
    else out[k] = v;
  }
  return out;
}

function trunc(s: string, max: number): string {
  if (!s || s.length <= max) return s;
  return s.slice(0, max) + `…(+${s.length - max} chars)`;
}

function userLabel(u: any): string {
  if (!u) return 'Guest';
  const name =
    [u.firstname, u.lastname].filter(Boolean).join(' ') ||
    u.email ||
    `id:${u.id}`;
  return `${name}${u.telephone ? ' ' + u.telephone : ''}`;
}

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  private static requestCounter = 0;

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    // request id (reset daily)
    const now = new Date();
    if (now.getHours() === 0 && now.getMinutes() === 0) {
      HttpLoggingInterceptor.requestCounter = 0;
    }
    const requestId = ++HttpLoggingInterceptor.requestCounter;

    // request metadata
    const { method, url, body, params, query, headers } = req;
    const ip =
      req.ip ||
      headers?.['x-forwarded-for'] ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress;
    const host = req.hostname || headers?.host;
    const ua = headers?.['user-agent'];
    const user = req.user;
    const start = Date.now();

    // sanitize inputs
    const filteredBody = sanitize(body, [
      'password',
      'passcode',
      'pin',
      'oldPassword',
      'newPassword',
      'confirmPassword',
      'tokens',
      'accessToken',
      'refreshToken',
      'access_token',
      'refresh_token',
      'token',
      'otp',
      'secret',
      'mfaSecret',
    ]);

    // read-only enforcement
    if (user?.roles?.length) {
      const names: string[] = user.roles.map((r: any) => r.name);
      const isReadOnly = names.some((n) => READONLY_ROLES.has(n));
      if (isReadOnly && method !== 'GET') {
        const payload = method === 'GET' ? { query } : { body: filteredBody };
        if (shouldSample() && levelEnabled('warn')) {
          const payloadStr = trunc(safeJson(payload), LOG_MAX_REQ);
          logBoth.warn({
            ts: new Date().toISOString(),
            requestId,
            level: 'warn',
            msg: 'Read-only role attempted non-GET request',
            method,
            url,
            user: userLabel(user),
            roles: names,
            ip,
            host,
            ua,
            payload: payloadStr,
          });
        }
        return throwError(
          () =>
            new ForbiddenException(
              'Forbidden: read-only role can only view data',
            ),
        );
      }
    }

    // request log (sampled)
    if (shouldSample() && levelEnabled('info')) {
      const reqPayload = method === 'GET' ? { query } : { body: filteredBody };
      const reqPreview = jsonPreview(reqPayload, {
        maxString: 200,
        maxArray: 30,
        maxProps: 60,
        maxDepth: 50,
      });

      logPlain('Request', {
        ts: new Date().toISOString(),
        requestId,
        user: userLabel(user),
        method,
        url,
        ip,
        host,
        ua,
        params,
        payload: reqPreview,
      });
    }

    // --- Response logging with filtered data ---
    return next.handle().pipe(
      tap((data) => {
        const duration = Date.now() - start;
        const statusCode = res.statusCode || 200;

        if (shouldSample() && levelEnabled('info')) {
          // ✅ Filter sensitive data from response
          const filtered = sanitize(data, [
            'password',
            'passcode',
            'pin',
            'oldPassword',
            'newPassword',
            'confirmPassword',
            'tokens',
            'accessToken',
            'refreshToken',
            'access_token',
            'refresh_token',
            'token',
            'otp',
            'secret',
            'mfaSecret',
          ]);

          const resPreview = jsonPreview(filtered, {
            maxString: 200,
            maxArray: 50,
            maxProps: 100,
            maxDepth: 50,
          });

          // ✅ Put response data in "data" object
          logPlain('Response', {
            ts: new Date().toISOString(),
            requestId,
            user: userLabel(user),
            method,
            url,
            status: statusCode,
            timeMs: duration,
            data: resPreview, // ✅ Nested in "data" key
          });
        }
      }),
      catchError((err) => {
        const duration = Date.now() - start;
        const status = err?.status ?? 500;

        const errPreview = jsonPreview(
          {
            name: err?.name,
            message: err?.message,
            stack: isProd ? undefined : err?.stack,
          },
          { maxString: 300, maxDepth: 3, maxProps: 20 },
        );

        if (shouldSample() && levelEnabled('error')) {
          logPlain('Error', {
            ts: new Date().toISOString(),
            requestId,
            user: userLabel(user),
            level: 'error',
            msg: 'HTTP error',
            method,
            url,
            status,
            timeMs: duration,
            error: errPreview,
          });
        }
        return throwError(() => err);
      }),
    );
  }
}
