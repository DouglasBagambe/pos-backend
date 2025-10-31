import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiCookieAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/commons/guards/jwt-auth.guard';
import { RolesGuard } from 'src/commons/guards/roles.guard';
import { TenantsService } from '../services/tenant.service';
import { UserRole } from 'src/commons/shared/enums/users.enum';
import { CurrentUser } from "src/commons/decorators/current-user.decorator";
import {
  CreateTenantDto,
  UpdateTenantDto,
  AddMemberDto,
  TenantResponseDto,
} from "../dto/tenant.dto";
import { TenantMemberResponseDto } from "../dto/tenant-membership.dto";
import { Roles } from 'src/commons/decorators/roles.decorator';
import { AuditLog } from 'src/commons/decorators/audit-log.decorator';


@ApiTags('Tenants')
@Controller('tenants')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth('access_token')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}
  @Get()
  @ApiOperation({ summary: 'List all tenants (or user tenants)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({
    status: 200,
    description: 'List of tenants',
    type: [TenantResponseDto],
  })
  async listTenants(
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: string[],
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
  ) {
    const isSuperAdmin = roles.includes(UserRole.SUPER_ADMIN);
    const tenants = isSuperAdmin
      ? await this.tenantsService.findAll(page, limit)
      : await this.tenantsService.findUserTenants(userId, page, limit);

    return {
      tenants,
      pagination: {
        page,
        limit,
        total: tenants.length,
        totalPages: Math.ceil(tenants.length / limit),
      },
    };
  }

  /** Get a single tenant by ID */
  @Get(':id')
  @ApiOperation({ summary: 'Get a single tenant by ID' })
  @ApiResponse({ status: 200, type: TenantResponseDto })
  async getTenantById(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: string[],
  ) {
    const isSuperAdmin = roles.includes(UserRole.SUPER_ADMIN);
    return await this.tenantsService.findOne(id, userId, isSuperAdmin);
  }

  /** List members of a tenant */
  @Get('members')
  @ApiOperation({ summary: 'List tenant members' })
  @ApiResponse({ status: 200, type: [TenantMemberResponseDto] })
  async listMembers(
    @Query('tenantId') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    const members = await this.tenantsService.getMembers(tenantId, userId);
    return { members };
  }
  @Post()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create new tenant (SuperAdmin only)' })
  @ApiResponse({
    status: 201,
    description: 'Tenant created',
    type: TenantResponseDto,
  })
  @AuditLog({ action: 'tenant.created', resourceType: 'tenant' })
  async createTenant(
    @Body() createTenantDto: CreateTenantDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.tenantsService.create(createTenantDto, userId);
  }

  @Patch(':tenantId')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update tenant (TenantLeader or SuperAdmin)' })
  @ApiResponse({
    status: 200,
    description: 'Tenant updated',
    type: TenantResponseDto,
  })
  @AuditLog({ action: 'tenant.updated', resourceType: 'tenant' })
  async updateTenant(
    @Param('tenantId') tenantId: string,
    @Body() updateTenantDto: UpdateTenantDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.tenantsService.update(tenantId, updateTenantDto, userId);
  }

  @Delete(':tenantId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete tenant (SuperAdmin only)' })
  @AuditLog({ action: 'tenant.deleted', resourceType: 'tenant', requireMfa: true })
  async deleteTenant(
    @Param('tenantId') tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    await this.tenantsService.delete(tenantId, userId);
  }

  @Post('members/:tenantId')
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Add member to tenant' })
  @ApiResponse({
    status: 201,
    description: 'Member added',
    type: TenantMemberResponseDto,
  })
  @AuditLog({ action: 'tenant.member_added', resourceType: 'tenant' })
  async addMember(
    @Param('tenantId') tenantId: string,
    @Body() addMemberDto: AddMemberDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.tenantsService.addMember(tenantId, addMemberDto, userId);
  }

  @Delete('members/:tenantId/:memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles( UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Remove member from tenant' })
  @AuditLog({ action: 'tenant.member_removed', resourceType: 'tenant' })
  async removeMember(
    @Param('tenantId') tenantId: string,
    @Param('memberId') memberId: string,
    @CurrentUser('id') userId: string,
  ) {
    await this.tenantsService.removeMember(tenantId, memberId, userId);
  }
}
