import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import * as path from 'path';

const customLogFormat = winston.format.printf(({ level, message, timestamp }) => {
  const indent = '    ';
  let formattedMessage = message;

  if (typeof message === 'string' && message.includes(' | ')) {
    formattedMessage = message.split(' | ').join(`\n${indent}`);
  } else if (typeof message === 'object') {
    formattedMessage = JSON.stringify(message, null, 2);
  }

  return `${timestamp} [${level.toUpperCase()}]:\n${indent}${formattedMessage}\n`;
});

// Get logs directory from environment variable or fallback to 'logs'
const logsDir = process.env.LOGS_DIR || 'logs';

export const logger = winston.createLogger({
  level: 'info',
  transports: [
    // new winston.transports.Console({
    //   format: winston.format.combine(
    //     winston.format.timestamp({ format: 'DD-MM-YYYY HH:mm:ss' }),
    //     winston.format.splat(),
    //     winston.format.colorize(),
    //     customLogFormat
    //   ),
    // }),
    new DailyRotateFile({
      filename: path.join(logsDir, 'http-requests-%DATE%.log'),
      datePattern: 'DD-MM-YYYY',
      maxFiles: '3m',
      format: winston.format.combine(
        winston.format.timestamp({ format: 'DD-MM-YYYY HH:mm:ss' }),
        winston.format.splat(),
        customLogFormat,
      ),
    }),
  ],
});


