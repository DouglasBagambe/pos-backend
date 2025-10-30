import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { logger } from 'src/commons/utils/winston-logger';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<any>(); 

    const isHttpException = exception instanceof HttpException;
    const status = isHttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const responseData = isHttpException ? exception.getResponse() : {};
    const message = this.extractMessage(responseData, exception);

    const ip =
      request.ip || request.headers['x-forwarded-for'] || request.connection?.remoteAddress;
    const userAgent = request.headers['user-agent'] || 'unknown';
    const hostName = request.hostname || request.headers?.host || 'unknown';

    const user = request.user
      ? `${request.user.firstname ?? ''} ${request.user.lastname ?? ''} (${request.user.email ?? ''} ${request.user.telephone ?? ''})`
      : 'Guest';

    const errorDetails = {
      method: request.method,
      path: request.url,
      statusCode: status,
      user,
      ip,
      host: hostName,
      userAgent,
      timestamp: new Date().toISOString(),
    };

    // Log detailed error
    logger.error(
      `[${errorDetails.timestamp}] [${errorDetails.method}] ${errorDetails.path} | Status: ${status} | User: ${user} | IP: ${ip} | UA: ${userAgent}`,
    );
    if (!(exception instanceof HttpException)) {
      logger.error(`Unhandled Exception: ${(exception as Error).message}`);
      logger.error(`Unhandled Exception Stack:\n${(exception as Error).stack}`);
    }

    response.code(status).send({
      statusCode: status,
      message,
      path: request.url,
      timestamp: errorDetails.timestamp,
    });
  }

  private extractMessage(responseData: any, exception: unknown): string {
    if (typeof responseData === 'string') return responseData;
    if (typeof responseData === 'object' && responseData.message) return responseData.message;
    if (exception instanceof Error) return exception.message;
    return 'Internal server error';
  }
}
