import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class TokenRefreshInterceptor implements NestInterceptor {
  constructor(private jwt: JwtService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const req: any = ctx.getRequest();
    const reply = ctx.getResponse(); // works with Fastify

    const auth = req.headers['authorization'] as string | undefined;
    if (!auth?.startsWith('Bearer ')) return next.handle();

    const token = auth.slice(7);
    try {
      const payload: any = this.jwt.decode(token);
      if (payload?.exp && payload?.iat) {
        const now = Math.floor(Date.now() / 1000);
        const halfLife = (payload.exp - payload.iat) / 2;
        if (payload.exp - now <= halfLife) {
          const newToken = this.jwt.sign({
            sub: payload.sub,
            email: payload.email,
            roles: payload.roles,
          });
          reply.header('authorization', `Bearer ${newToken}`);        }
      }
    } catch {}

    return next.handle().pipe(tap(() => {}));
  }
}
