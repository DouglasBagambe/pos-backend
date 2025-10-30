import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const method = request.method;

    return next.handle().pipe(
      map(responseData => {
        // If already formatted, don't touch it
        if (
          responseData &&
          typeof responseData === 'object' &&
          'statusCode' in responseData &&
          'message' in responseData &&
          'data' in responseData
        ) {
          return responseData;
        }

        // Auto generate dynamic message based on HTTP method
        const defaultMessages = {
          GET: 'Data fetched successfully',
          POST: 'Created successfully',
          PUT: 'Updated successfully',
          PATCH: 'Updated successfully',
          DELETE: 'Deleted successfully',
        };

        const message = defaultMessages[method] || 'Request successful';
        const statusCode = context.switchToHttp().getResponse().statusCode;

        // If paginated object (has data and pagination keys), wrap directly
        if (
          responseData &&
          typeof responseData === 'object' &&
          'data' in responseData &&
          'pagination' in responseData
        ) {
          return {
            statusCode,
            message,
            data: responseData, // no extra nesting
          };
        }

        // Else normal wrap
        return {
          statusCode,
          message,
          data: responseData,
        };
      }),
    );
  }
}
