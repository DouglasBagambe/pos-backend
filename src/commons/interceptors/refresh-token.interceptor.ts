import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable} from 'rxjs';
import { AuthService } from 'src/modules/auth/services/auth.service';
import { User } from 'src/modules/users/entities/user.entity';
import { FastifyReply } from 'fastify';

@Injectable()
export class TokenRefreshInterceptor implements NestInterceptor {
  constructor(private authService: AuthService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const req: any = ctx.getRequest();
    const reply = ctx.getResponse();

    const auth = req.headers['authorization'] || req.cookies['accessToken'];

    // If no Bearer token, proceed without refresh
    if (!auth || !auth.startsWith('Bearer ')) {
      return next.handle();
    }

    const token = auth.slice(7);

    // Wrap async logic in Observable
    // Convert to Observable by wrapping in a Promise
    return new Observable((subscriber) => {
      (async () => {
        try {
          await this.handleTokenRefresh(req.user, token, reply);
          next.handle().subscribe(subscriber);
        } catch (error) {
          subscriber.error(error);
        }
      })();
    });
  }

  private async handleTokenRefresh(user:User, token: string, reply: FastifyReply): Promise<void> {
    try {
      const payload: any = await this.authService.decodeToken(token);
      console.log('Token payload for auto refresh check:', payload);

      if (payload?.exp && payload?.iat) {
        const now = Math.floor(Date.now() / 1000);
        const halfLife = (payload.exp - payload.iat) / 2;

        // Check if token is past half its lifetime
        if (payload.exp - now <= halfLife) {
          const newToken = await this.authService.createSessionTokens(
            user,
            payload.sessionId,
          );

          // Set new cookie
          reply.setCookie('accessToken', newToken.accessToken, {
            httpOnly: true,
            secure: true,
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
          });

          // Add new token to response headers
          reply.header('x-refresh-token', newToken.refreshToken);
        }
      }
    } catch (error) {
      console.error('Autom,atic Token refresh error:', error);
      // Silently fail - let the request proceed with existing token
      // You could also log this error if needed
    }
  }
}
