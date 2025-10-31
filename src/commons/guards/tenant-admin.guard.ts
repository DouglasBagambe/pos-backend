import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { TenantMembershipService } from "src/modules/tenants/services/tenant-membership.service";

@Injectable()
export class TenantAdminGuard implements CanActivate {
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

    const isAdmin = await this.tenantntMembershipService.isTenantAdmin(
      user.id,
      tenantntId,
    );

    if (!isAdmin) {
      throw new ForbiddenException(
        "Only tenantnt administrators can perform this action",
      );
    }

    return true;
  }
}
