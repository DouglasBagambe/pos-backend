import { Controller, Get, NotFoundException, Param, ParseIntPipe, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { Permission } from "../entities/permissions.entity";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PermissionsService } from "../services/permission.service";
import { AuditView } from "src/commons/decorators/audit-log.decorator";
import { RolesGuard } from "src/commons/guards/roles.guard";
import { UserRole } from "src/commons/shared/enums/user-role.enum";
import { Roles } from "src/commons/decorators/roles.decorator";

@ApiTags('Permissions')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.FINANCE_MANAGER)
@Controller('permissions')
export class PermissionController {
  constructor(
    private readonly permissionsService: PermissionsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get all roles' })
  @AuditView('PERMISSION_VIEW', 'User viewed all permissions')
  async getAll() {
    return await this.permissionsService.findAll();
  }
}