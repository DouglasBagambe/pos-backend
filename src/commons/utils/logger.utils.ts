import { Injectable, Logger } from '@nestjs/common';
import * as winston from 'winston';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class TransactionLoggerService {
  private readonly logger: winston.Logger;
  private readonly logDirectory = 'logs/transactions';

  constructor() {
    if (!fs.existsSync(this.logDirectory)) {
      fs.mkdirSync(this.logDirectory, { recursive: true });
    }

    const filename = path.join(this.logDirectory, this.customFilename());
    this.logger = winston.createLogger({
      transports: [
        new winston.transports.File({
          filename: filename,
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.printf(info => this.formatLog(info)),
          ),
        }),
      ],
    });
  }

  private customFilename(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `txn-${day}-${month}-${year}.log`;
  }

  private formatLog(info: any): string {
    if (info.message === 'Request:') {
      const {
        url,
        FromFri,
        ToFri,
        Amount,
        Currency,
        ExternalTransactionId,
        FromMessage,
        ReferenceId,
        telecom,
        clientName,
      } = info.request ?? {};
      return (
        `-------------------START REQUEST-------------------\n` +
        `[${info.timestamp}] [${info.level}]:\n` +
        `URL: ${url}\n` +
        `Telecom: ${telecom ?? ''}\n` +
        `FromFri: ${FromFri ?? ''}\n` +
        `ToFri: ${ToFri ?? ''}\n` +
        `Amount: ${Amount ?? ''}\n` +
        `clientName: ${clientName ?? ''}\n` +
        `Currency: ${Currency ?? ''}\n` +
        `ExternalTransactionId: ${ExternalTransactionId ?? ''}\n` +
        `FromMessage: ${FromMessage ?? ''}\n` +
        `ReferenceId: ${ReferenceId ?? ''}\n`
      );
    } else if (info.message === 'Response:') {
      const { data, message, transactionId, status } = info.response ?? {};
      return (
        `-------------------RESPONSE-------------------\n` +
        `[${info.timestamp}] [${info.level}]:\n` +
        `transactionId: ${transactionId ?? 'N/A'}\n` +
        `Transaction Charge: ${status === 200 ? process.env.TRANSACTION_CHARGES : 0}\n` +
        `Message: ${message ?? ''}\n` +
        `Status: ${status ?? ''}\n` +
        `\n`
      );
    } else {
      return `${info.timestamp} ${info.level}: ${info.message}`;
    }
  }

  logTransaction(request: any, response: any): void {
    try {
      this.logger.info('Request:', { request });
      this.logger.info('Response:', { response });
    } catch (err) {
      Logger.error('Error in logRequestAndResponse', err);
    }
  }
}
