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
  HttpStatus,
  HttpCode,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { MembershipService } from '../services/membership.service';
import {
  AddMembershipDto,
  UpdateMembershipDto,
  FilterMembershipDto,
} from '../dto/membership.dto';
import {
  MembershipResponseDto,
  PaginatedMembershipResponseDto,
  MemberPermissionsResponseDto,
} from '../dto/responses/membership-responses.dto';
import { JwtAuthGuard } from 'src/commons/guards/jwt-auth.guard';
import { GetCurrentUser } from 'src/commons/decorators/current-user.decorator';
import { User } from 'src/modules/users/entities/user.entity';
import { AssignRoleDto } from '../dto/membership-role.dto';

@ApiTags('Tenant Memberships')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('memberships')
export class MembershipController {
  constructor(private readonly membershipService: MembershipService) {}

  @Post()
  @ApiOperation({
    summary: 'Add member to tenant',
    description:
      'Add a user as a member to a tenant with specific roles. Creates user if they do not exist.',
  })
  @ApiBody({ type: AddMembershipDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Member added successfully',
    type: MembershipResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'User is already a member of this tenant',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Tenant has reached maximum capacity',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User, tenant, or role not found',
  })
  async addMember(
    @Body() addMembershipDto: AddMembershipDto,
    @GetCurrentUser() user: User,
  ): Promise<MembershipResponseDto> {
    return await this.membershipService.addMembership(
      addMembershipDto,
      user.id,
    );
  }

  @Get()
  @ApiOperation({
    summary: 'Get all memberships',
    description: 'Retrieve a paginated list of tenant memberships with filters',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Memberships retrieved successfully',
    type: PaginatedMembershipResponseDto,
  })
  async findAll(
    @Query() filterDto: FilterMembershipDto,
  ): Promise<PaginatedMembershipResponseDto> {
    return await this.membershipService.findAll(filterDto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get membership by ID',
    description: 'Retrieve detailed information about a specific membership',
  })
  @ApiParam({
    name: 'id',
    description: 'Membership UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Membership retrieved successfully',
    type: MembershipResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Membership not found',
  })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MembershipResponseDto> {
    return await this.membershipService.findById(id);
  }

  @Get('tenant/:tenantId')
  @ApiOperation({
    summary: 'Get all members of a tenant',
    description: 'Retrieve all members belonging to a specific tenant',
  })
  @ApiParam({
    name: 'tenantId',
    description: 'Tenant UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Members retrieved successfully',
    type: [MembershipResponseDto],
  })
  async getTenantMembers(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<MembershipResponseDto[]> {
    return await this.membershipService.getMemberships(tenantId);
  }

  @Get('user/:userId')
  @ApiOperation({
    summary: 'Get all tenant memberships of a user',
    description: 'Retrieve all tenants that a user is a member of',
  })
  @ApiParam({
    name: 'userId',
    description: 'User UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User memberships retrieved successfully',
    type: [MembershipResponseDto],
  })
  async getUserMemberships(
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<MembershipResponseDto[]> {
    return await this.membershipService.getUserMemberships(userId);
  }

  @Get('user/:userId/tenant/:tenantId')
  @ApiOperation({
    summary: 'Get user membership in specific tenant',
    description: 'Retrieve membership details for a user in a specific tenant',
  })
  @ApiParam({
    name: 'userId',
    description: 'User UUID',
  })
  @ApiParam({
    name: 'tenantId',
    description: 'Tenant UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Membership retrieved successfully',
    type: MembershipResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Membership not found',
  })
  async findByUserAndTenant(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<MembershipResponseDto> {
    return await this.membershipService.findByUserAndTenant(userId, tenantId);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Update membership',
    description:
      'Update membership details including roles, department, and status',
  })
  @ApiParam({
    name: 'id',
    description: 'Membership UUID',
  })
  @ApiBody({ type: UpdateMembershipDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Membership updated successfully',
    type: MembershipResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Membership or roles not found',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateMembershipDto: UpdateMembershipDto,
    @GetCurrentUser() user: User,
  ): Promise<MembershipResponseDto> {
    return await this.membershipService.update(
      id,
      updateMembershipDto,
      user.id,
    );
  }

  @Put(':id/roles')
  @ApiOperation({
    summary: 'Assign roles to member',
    description: 'Replace current roles with new set of roles for a member',
  })
  @ApiParam({
    name: 'id',
    description: 'Membership UUID',
  })
  @ApiBody({ type: AssignRoleDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Roles assigned successfully',
    type: MembershipResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Membership or roles not found',
  })
  async assignRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() assignRolesDto: AssignRoleDto,
    @GetCurrentUser() user: User,
  ): Promise<MembershipResponseDto> {
    return await this.membershipService.assignRoles(
      id,
      assignRolesDto.roleIds,
      user.id,
    );
  }

  @Put(':id/activate')
  @ApiOperation({
    summary: 'Activate membership',
    description: 'Activate a suspended or inactive membership',
  })
  @ApiParam({
    name: 'id',
    description: 'Membership UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Membership activated successfully',
    type: MembershipResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Membership is already active',
  })
  async activate(
    @Param('id', ParseUUIDPipe) id: string,
    @GetCurrentUser() user: User,
  ): Promise<MembershipResponseDto> {
    return await this.membershipService.activate(id, user.id);
  }

  @Put(':id/suspend')
  @ApiOperation({
    summary: 'Suspend membership',
    description: 'Suspend an active membership',
  })
  @ApiParam({
    name: 'id',
    description: 'Membership UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Membership suspended successfully',
    type: MembershipResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Membership is already suspended',
  })
  async suspend(
    @Param('id', ParseUUIDPipe) id: string,
    @GetCurrentUser() user: User,
  ): Promise<MembershipResponseDto> {
    return await this.membershipService.suspend(id, user.id);
  }

  @Get(':id/permissions')
  @ApiOperation({
    summary: 'Get member permissions',
    description: 'Retrieve all permissions for a member across all their roles',
  })
  @ApiParam({
    name: 'id',
    description: 'Membership UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Permissions retrieved successfully',
    type: MemberPermissionsResponseDto,
  })
  async getMemberPermissions(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MemberPermissionsResponseDto> {
    const permissions =
      await this.membershipService.getMembershipPermissions(id);
    return { permissions };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove member from tenant',
    description: 'Soft delete a membership, removing user from tenant',
  })
  @ApiParam({
    name: 'id',
    description: 'Membership UUID',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Member removed successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Membership not found',
  })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @GetCurrentUser() user: User,
  ): Promise<void> {
    await this.membershipService.remove(id, user.id);
  }
}
