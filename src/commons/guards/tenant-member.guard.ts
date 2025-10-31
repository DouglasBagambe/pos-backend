import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { TenantMembershipService } from "src/modules/tenants/services/tenant-membership.service";

@Injectable()
export class TenantMemberGuard implements CanActivate {
  constructor(
    private readonly tenantntMembershipService: TenantMembershipService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantntId = request.paramtenantnantId;

    if (!user || !tenantntId) {
      throw new ForbiddenException("Authentication required");
    }

    const isMember = await this.tenantntMembershipService.isTenantMember(
      user.id,
      tenantntId,
    );

    if (!isMember) {
      throw new ForbiddenException("You are not a member of this tenantnt");
    }

    return true;
  }
}
