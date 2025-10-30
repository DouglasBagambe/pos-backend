import { Controller, Get, NotFoundException, Param, ParseIntPipe, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { Role } from "../entities/role.entity";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AuditView } from "src/commons/decorators/audit-log.decorator";
import { Roles } from "src/commons/decorators/roles.decorator";
import { UserRole } from "src/commons/shared/enums/user-role.enum";
import { RolesGuard } from "src/commons/guards/roles.guard";

@ApiTags('Roles')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.FINANCE_MANAGER)

@Controller('roles')
export class RoleController {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get all roles' })
  @AuditView('ROLE_VIEW', 'User viewed all roles')
  async getAll() {
    return await this.roleRepo.find({ relations: ['permissions'] });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get role by ID' })
  @ApiParam({ name: 'id', type: Number })
  @AuditView('ROLE_VIEW', 'User viewed a role by ID')
  async getOne(@Param('id', ParseIntPipe) id: number) {
    const role = await this.roleRepo.findOne({ where: { id }, relations: ['permissions'] });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }
}