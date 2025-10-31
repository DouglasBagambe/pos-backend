import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';

@Injectable()
export class AppRoleAuthGuard extends AuthGuard('approle') {
  constructor(private reflector: Reflector) {
    super();
  }

  handleRequest(err: any, appRole: any, info: any) {
    if (err || !appRole) {
      throw err || new UnauthorizedException('Invalid API key');
    }
    return appRole;
  }
}
