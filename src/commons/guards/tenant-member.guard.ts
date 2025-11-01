import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { MembershipService } from 'src/modules/tenants/services/membership.service';

@Injectable()
export class MembershipGuard implements CanActivate {
  constructor(private readonly membershipService: MembershipService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = request.paramtenantnantId;

    if (!user || !tenantId) {
      throw new ForbiddenException('Authentication required');
    }

    const isMembership = await this.membershipService.isMember(
      user.id,
      tenantId,
    );

    if (!isMembership) {
      throw new ForbiddenException('You are not a member of this tenant');
    }

    return true;
  }
}
