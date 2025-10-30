import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { User } from 'src/modules/users/entities/user.entity';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.get<string[]>('roles', context.getHandler());
    if (!roles) {
      return true;
    }
    const request = context.switchToHttp().getRequest();
    const user: User = request.user;

    if (!user || !user.roles || !Array.isArray(user.roles)) {
      console.log('User', user);
      throw new ForbiddenException('Unauthorized access');
    }

    const hasRole = user.roles.some(role => roles.includes(role.name));

    if (!hasRole) {
      throw new ForbiddenException('You do not have permission (Roles)');
    }

    return true;
  }
}
