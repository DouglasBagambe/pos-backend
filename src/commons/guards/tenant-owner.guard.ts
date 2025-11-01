import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { MembershipService } from 'src/modules/tenants/services/membership.service';

@Injectable()
export class TenantOwnerGuard implements CanActivate {
  constructor(private readonly membershipService: MembershipService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = request.paramtenantnantId;

    if (!user || !tenantId) {
      throw new ForbiddenException('Authentication required');
    }

    const isOwner = await this.membershipService.isTenantAdmin(
      user.id,
      tenantId,
    );

    if (!isOwner) {
      throw new ForbiddenException(
        'Only tenant owner can perform this action',
      );
    }

    return true;
  }
}
