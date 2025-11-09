import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  StreamableFile,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';

export const ResponseMessage = (message: string) =>
  Reflector.createDecorator<string>({
    key: 'response_message',
  })(message);

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const method = request.method;

    return next.handle().pipe(
      map((responseData) => {
        // === Skip file or stream responses ===
        if (responseData instanceof StreamableFile) return responseData;
        if (response.getHeader('content-type')?.includes('text/event-stream'))
          return responseData;

        // === Unwrap nested { data: { ... } } patterns ===
        let data = responseData;
        while (
          data &&
          typeof data === 'object' &&
          'data' in data &&
          Object.keys(data).length === 1
        ) {
          data = data.data; // peel nested layers
        }

        const customMessage = this.reflector.get<string>(
          'response_message',
          context.getHandler(),
        );

        const defaultMessages: Record<string, string> = {
          GET: 'Data retrieved successfully',
          POST: 'Resource created successfully',
          PUT: 'Resource updated successfully',
          PATCH: 'Resource updated successfully',
          DELETE: 'Resource deleted successfully',
        };

        const defaultMessage = defaultMessages[method] || 'Request successful';
        const statusCode =
          (data && data.statusCode) || response.statusCode || 200;
        const message =
          (data && data.message) || customMessage || defaultMessage;

          // remove cyustom message from data as it's now top-level
          if (data && typeof data === 'object' && 'message' in data) {
            const { message, ...rest } = data;
            data = rest;
          }

        // === Ensure final top-level shape ===
        const finalData =
          data && typeof data === 'object' && 'data' in data ? data.data : data;

        return {
          statusCode,
          message,
          data: finalData ?? null,
          timestamp: (data && data.timestamp) || new Date().toISOString(),
        };
      }),
    );
  }
}
