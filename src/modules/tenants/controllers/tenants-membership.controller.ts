import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  NotFoundException,
  UseInterceptors,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";

import {
  AddTenantMemberDto,
  BulkAddMembersDto,
  UpdateMemberRoleDto,
  TransferOwnershipDto,
  TenantMemberFiltersDto,
  TenantMemberResponseDto,
  BulkAddResultDto,
} from "../dto/tenant-membership.dto";
import { AuditLog } from "src/commons/decorators/audit-log.decorator";
import { JwtAuthGuard } from "src/commons/guards/jwt-auth.guard";
import { TenantMembershipService } from "../services/tenant-membership.service";
import { TenantAdminGuard } from "src/commons/guards/tenant-admin.guard";
import { CacheInterceptor } from "@nestjs/cache-manager";

@ApiTags("Tenant Membership")
@ApiBearerAuth()
@Controller("tenants/:tenantId/members")
@UseInterceptors(CacheInterceptor)
@UseGuards(JwtAuthGuard)
export class TenantMembershipController {
  constructor(
    private readonly tenantMembershipService: TenantMembershipService,
  ) {}

  /**
   * Get all tenant members
   * GET /tenants/:tenantId/members
   */
  @Get()
  @UseGuards(TenantAdminGuard)
  @ApiOperation({
    summary: "Get tenant members",
    description: "Retrieve all members of a tenant with optional filters",
  })
  @ApiParam({
    name: "tenantId",
    description: "Tenant ID",
    type: "string",
  })
  @ApiQuery({
    name: "role",
    required: false,
    enum: ["owner", "admin", "member", "viewer"],
    description: "Filter by role",
  })
  @ApiQuery({
    name: "includeInactive",
    required: false,
    type: "boolean",
    description: "Include inactive users",
  })
  @ApiQuery({
    name: "search",
    required: false,
    type: "string",
    description: "Search by name, email, or username",
  })
  @ApiResponse({
    status: 200,
    description: "List of tenant members",
    type: [TenantMemberResponseDto],
  })
  @ApiResponse({ status: 403, description: "Forbidden - Not a tenant member" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  @AuditLog({
    action: "tenant.members.list",
    resourceType: "tenant_member",
  })
  async getTenantMembers(
    @Param("tenantId") tenantId: string,
    @Query() filters: TenantMemberFiltersDto,
  ) {
    let members;

    if (filters.search) {
      members = await this.tenantMembershipService.searchMembers(
        tenantId,
        filters.search,
      );
    } else {
      members = await this.tenantMembershipService.getTenantMembers(tenantId, {
        role: filters.role,
        includeInactive: filters.includeInactive,
      });
    }

    return {
      success: true,
      data: members.map(this.formatMemberResponse),
      total: members.length,
    };
  }

  /**
   * Get tenant member statistics
   * GET /tenants/:tenantId/members/stats
   */
  @Get("stats")
  @UseGuards(TenantAdminGuard)
  @ApiOperation({
    summary: "Get tenant member statistics",
    description: "Get count of members by role",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiResponse({
    status: 200,
    description: "Member statistics",
    schema: {
      example: {
        success: true,
        data: {
          total: 10,
          owners: 1,
          admins: 2,
          members: 5,
          viewers: 2,
        },
      },
    },
  })
  @AuditLog({
    action: "tenant.members.stats",
    resourceType: "tenant_member",
  })
  async getMemberStats(@Param("tenantId") tenantId: string) {
    const stats =
      await this.tenantMembershipService.countMembersByRole(tenantId);

    return {
      success: true,
      data: stats,
    };
  }

  /**
   * Get pending members
   * GET /tenants/:tenantId/members/pending
   */
  @Get("pending")
  @UseGuards(TenantAdminGuard)
  @ApiOperation({
    summary: "Get pending members",
    description: "Get all members with pending approval status",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiResponse({
    status: 200,
    description: "List of pending members",
    type: [TenantMemberResponseDto],
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Requires tenant admin role",
  })
  @AuditLog({
    action: "tenant.members.pending.list",
    resourceType: "tenant_member",
  })
  async getPendingMembers(@Param("tenantId") tenantId: string) {
    const members =
      await this.tenantMembershipService.getPendingMembers(tenantId);

    return {
      success: true,
      data: members.map(this.formatMemberResponse),
      total: members.length,
    };
  }

  /**
   * Get specific tenant member
   * GET /tenants/:tenantId/members/:userId
   */
  @Get(":userId")
  @UseGuards(TenantAdminGuard)
  @ApiOperation({
    summary: "Get tenant member details",
    description: "Get details of a specific tenant member",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiParam({ name: "userId", description: "User ID" })
  @ApiResponse({
    status: 200,
    description: "Tenant member details",
    type: TenantMemberResponseDto,
  })
  @ApiResponse({ status: 404, description: "Member not found" })
  @AuditLog({
    action: "tenant.member.view",
    resourceType: "tenant_member",
  })
  async getTenantMember(
    @Param("tenantId") tenantId: string,
    @Param("userId", ParseUUIDPipe) userId: string,
  ) {
    const member = await this.tenantMembershipService.getMembership(
      userId,
      tenantId,
    );

    if (!member) {
      throw new NotFoundException("Tenant member not found");
    }

    return {
      success: true,
      data: this.formatMemberResponse(member),
    };
  }

  /**
   * Add a new tenant member
   * POST /tenants/:tenantId/members
   */
  @Post()
  @UseGuards(TenantAdminGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Add tenant member",
    description: "Add a new member to the tenant (admin only)",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiResponse({
    status: 201,
    description: "Member added successfully",
    type: TenantMemberResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Requires tenant admin role",
  })
  @ApiResponse({ status: 409, description: "User already a member" })
  @AuditLog({
    action: "tenant.member.added",
    resourceType: "tenant_member",
    requireMfa: false,
  })
  async addTenantMember(
    @Param("tenantId") tenantId: string,
    @Body() addMemberDto: AddTenantMemberDto,
    @Req() req: any,
  ) {
    const member = await this.tenantMembershipService.addTenantMember(
      tenantId,
      addMemberDto.email,
      addMemberDto.role,
      req.user.id,
    );

    return {
      success: true,
      data: this.formatMemberResponse(member),
      message: "Tenant member added successfully",
    };
  }

  /**
   * Bulk add tenant members
   * POST /tenants/:tenantId/members/bulk
   */
  @Post("bulk")
  @UseGuards(TenantAdminGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Bulk add tenant members",
    description: "Add multiple members to the tenant at once (admin only)",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiResponse({
    status: 201,
    description: "Bulk add results",
    type: BulkAddResultDto,
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Requires tenant admin role",
  })
  @AuditLog({
    action: "tenant.members.bulk_added",
    resourceType: "tenant_member",
    requireMfa: false,
  })
  async bulkAddMembers(
    @Param("tenantId") tenantId: string,
    @Body() bulkAddDto: BulkAddMembersDto,
    @Req() req: any,
  ) {
    const result = await this.tenantMembershipService.bulkAddMembers(
      tenantId,
      bulkAddDto.members,
      req.user.id,
    );

    return {
      success: true,
      data: {
        success: result.success.map(this.formatMemberResponse),
        failed: result.failed,
      },
      message: `Added ${result.success.length} members, ${result.failed.length} failed`,
    };
  }

  /**
   * Update member role
   * PUT /tenants/:tenantId/members/:userId/role
   */
  @Put(":userId/role")
  @UseGuards(TenantAdminGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Update member role",
    description: "Update the role of a tenant member (admin only)",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiParam({ name: "userId", description: "User ID" })
  @ApiResponse({
    status: 200,
    description: "Role updated successfully",
    type: TenantMemberResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Requires tenant admin role",
  })
  @ApiResponse({ status: 404, description: "Member not found" })
  @AuditLog({
    action: "tenant.member.role_updated",
    resourceType: "tenant_member",
    requireMfa: true,
  })
  async updateMemberRole(
    @Param("tenantId") tenantId: string,
    @Param("userId", ParseUUIDPipe) userId: string,
    @Body() updateRoleDto: UpdateMemberRoleDto,
    @Req() req: any,
  ) {
    const member = await this.tenantMembershipService.updateMemberRole(
      tenantId,
      userId,
      updateRoleDto.role,
      req.user.id,
    );

    return {
      success: true,
      data: this.formatMemberResponse(member),
      message: "Member role updated successfully",
    };
  }

  /**
   * Transfer ownership
   * POST /tenants/:tenantId/members/transfer-ownership
   */
  @Post("transfer-ownership")
  @UseGuards(JwtAuthGuard) // Custom guard would check if user is owner
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Transfer tenant ownership",
    description:
      "Transfer ownership of the tenant to another member (owner only)",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiResponse({
    status: 200,
    description: "Ownership transferred successfully",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Only tenant owner can transfer ownership",
  })
  @AuditLog({
    action: "tenant.ownership_transferred",
    resourceType: "tenant_member",
    requireMfa: true,
  })
  async transferOwnership(
    @Param("tenantId") tenantId: string,
    @Body() transferDto: TransferOwnershipDto,
    @Req() req: any,
  ) {
    const result = await this.tenantMembershipService.transferOwnership(
      tenantId,
      transferDto.newOwnerId,
      req.user.id,
    );

    return {
      success: true,
      data: {
        oldOwner: this.formatMemberResponse(result.oldOwner),
        newOwner: this.formatMemberResponse(result.newOwner),
      },
      message: "Ownership transferred successfully",
    };
  }

  /**
   * Approve pending member
   * POST /tenants/:tenantId/members/:userId/approve
   */
  @Post(":userId/approve")
  @UseGuards(TenantAdminGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Approve pending member",
    description: "Approve a pending tenant member (admin only)",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiParam({ name: "userId", description: "User ID" })
  @ApiResponse({
    status: 200,
    description: "Member approved successfully",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Requires tenant admin role",
  })
  @ApiResponse({ status: 404, description: "Member not found" })
  @AuditLog({
    action: "tenant.member.approved",
    resourceType: "tenant_member",
    requireMfa: false,
  })
  async approveMember(
    @Param("tenantId") tenantId: string,
    @Param("userId", ParseUUIDPipe) userId: string,
    @Req() req: any,
  ) {
    const user = await this.tenantMembershipService.approveMember(
      tenantId,
      userId,
      req.user.id,
    );

    return {
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstname: user.firstname,
        lastname: user.lastname,
        status: user.status,
      },
      message: "Member approved successfully",
    };
  }

  /**
   * Remove tenant member
   * DELETE /tenants/:tenantId/members/:userId
   */
  @Delete(":userId")
  @UseGuards(TenantAdminGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Remove tenant member",
    description: "Remove a member from the tenant (admin only)",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiParam({ name: "userId", description: "User ID" })
  @ApiResponse({
    status: 200,
    description: "Member removed successfully",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden - Requires tenant admin role",
  })
  @ApiResponse({ status: 404, description: "Member not found" })
  @AuditLog({
    action: "tenant.member.removed",
    resourceType: "tenant_member",
    requireMfa: true,
  })
  async removeMember(
    @Param("tenantId") tenantId: string,
    @Param("userId", ParseUUIDPipe) userId: string,
    @Req() req: any,
  ) {
    await this.tenantMembershipService.removeMember(
      tenantId,
      userId,
      req.user.id,
    );

    return {
      success: true,
      message: "Member removed successfully",
    };
  }

  /**
   * Leave tenant (self-removal)
   * POST /tenants/:tenantId/members/leave
   */
  @Post("leave")
  @UseGuards(TenantAdminGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Leave tenant",
    description: "Leave the tenant (self-removal)",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiResponse({
    status: 200,
    description: "Left tenant successfully",
  })
  @ApiResponse({
    status: 400,
    description: "Cannot leave - You are the owner or last admin",
  })
  @AuditLog({
    action: "tenant.member.left",
    resourceType: "tenant_member",
    requireMfa: false,
  })
  async leaveTenant(@Param("tenantId") tenantId: string, @Req() req: any) {
    await this.tenantMembershipService.leaveTenant(tenantId, req.user.id);

    return {
      success: true,
      message: "You have left the tenant",
    };
  }

  /**
   * Get my membership in the tenant
   * GET /tenants/:tenantId/members/me
   */
  @Get("me/membership")
  @UseGuards(TenantAdminGuard)
  @ApiOperation({
    summary: "Get my membership",
    description: "Get your own membership details in the tenant",
  })
  @ApiParam({ name: "tenantId", description: "Tenant ID" })
  @ApiResponse({
    status: 200,
    description: "Your membership details",
    type: TenantMemberResponseDto,
  })
  @AuditLog({
    action: "tenant.member.view_self",
    resourceType: "tenant_member",
  })
  async getMyMembership(@Param("tenantId") tenantId: string, @Req() req: any) {
    const member = await this.tenantMembershipService.getMembership(
      req.user.id,
      tenantId,
    );

    if (!member) {
      throw new NotFoundException("You are not a member of this tenant");
    }

    return {
      success: true,
      data: this.formatMemberResponse(member),
    };
  }

  // Helper method to format response
  private formatMemberResponse(member: any): TenantMemberResponseDto {
    return {
      tenantId: member.tenantId,
      userId: member.userId,
      role: member.role,
      addedAt: member.addedAt,
      addedBy: member.addedBy,
      user: {
        id: member.user.id,
        email: member.user.email,
        firstname: member.user.firstname,
        lastname: member.user.lastname,
        status: member.user.status,
        lastLoginAt: member.user.lastLoginAt,
      },
    };
  }
}
