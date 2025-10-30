import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { FastifyRequest, FastifyReply } from 'fastify';

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger(LoggingMiddleware.name);

  use(req: FastifyRequest, res: FastifyReply, next: () => void): void {
    const start = Date.now();
    console.log('Request Start Time:', req);
    this.logger.log('🚀 ---------------- Request Begin ----------------');
    this.logger.debug(`Method: ${req.method}`);
    this.logger.debug(`URL: ${req.url}`);
    this.logger.debug(`IP: ${req.headers['x-real-ip'] || req.ip}`);
    this.logger.debug(`Origin: ${req.headers.origin}`);
    this.logger.debug(`Referer: ${req.headers.referer}`);

    this.logger.debug(`Body: ${JSON.stringify(req.body)}`);
    this.logger.debug(`Query: ${JSON.stringify(req.query)}`);
    this.logger.debug(`Params: ${JSON.stringify(req.params)}`);

    // Log authenticated user details if available
    const user = (req as any).user;
    if (user) {
      const { firstname, lastname, email } = user;
      this.logger.debug(`User: ${firstname} ${lastname}, Email: ${email}`);
    } else {
      this.logger.debug('Unauthenticated Request');
    }

    next();
  }
}
