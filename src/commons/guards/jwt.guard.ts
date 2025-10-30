// jwt.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Optional,
} from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { FastifyRequest } from 'fastify';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { UserService } from 'src/modules/users/services/users.service';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from 'src/modules/users/entities/user.entity';
import { Repository } from 'typeorm';

@Injectable()
export class JwtAuthGuard implements CanActivate {

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @Optional() private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly cfg: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector?.getAllAndOverride?.(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]))
      return true;

    const req: FastifyRequest= ctx.switchToHttp().getRequest<FastifyRequest>();
    const token =
      this.bearer(req.headers.authorization) ||
      (req.cookies && (req.cookies['access_token'] as string));
    if (!token) throw new UnauthorizedException('Missing or invalid Authorization');

    const payload = await this.jwt.verifyAsync(token, {
      secret: this.cfg.get<string>('JWT_SECRET'),
    });
    if (!payload?.sub) throw new UnauthorizedException('Invalid or expired token');

    const user = await this.userRepository.findOne({
      where: { id: payload.sub },
    });
    user.lastSeen = new Date();
    this.userRepository.save(user);

    if (!user) throw new UnauthorizedException('User not found');
    
    req.user = user;

    return true;
  }

  private bearer(auth?: string): string | null {
    if (!auth) return null;
    const [scheme, token] = auth.split(' ');
    return /^Bearer$/i.test(scheme) && token ? token : null;
  }
}
