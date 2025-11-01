import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseInterceptors,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { CacheInterceptor } from '@nestjs/cache-manager';
import { UserService } from './services/users.service';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { UserStatus } from 'src/commons/shared/enums/user.enums';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
@UseInterceptors(CacheInterceptor)
export class UsersController {
  constructor(private readonly usersService: UserService) {}

  @Post()
  @ApiOperation({
    summary: 'Create user',
    description: 'Create a new user account',
  })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 409, description: 'Email or username already exists' })
  create(@Body() dto: CreateUserDto, @Req() req: any) {
    return this.usersService.create({ ...dto, createdBy: req.user?.id });
  }

  @Get()
  @ApiOperation({
    summary: 'List users',
    description: 'Super Admin: all users. Tenant Admin: users in their tenants',
  })
  @ApiQuery({ name: 'status', enum: UserStatus, required: false })
  @ApiQuery({ name: 'authProvider', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({
    name: 'tenantId',
    required: false,
    description: 'Filter by tenant',
  })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  @ApiResponse({ status: 200, description: 'Users retrieved' })
  findAll(@Query() filters: any, @Req() req: any) {
    const isSuperAdmin = req.user?.roles?.includes('SUPER_ADMIN');
    return this.usersService.findAll(filters, req.user?.id, isSuperAdmin);
  }

  @Get('me')
  @ApiOperation({
    summary: 'Get current user',
    description: 'Get authenticated user profile',
  })
  @ApiResponse({ status: 200, description: 'User profile' })
  getMe(@Req() req: any) {
    return this.usersService.findUserWithTenants(req.user.id);
  }

  @Get('me/tenants')
  @ApiOperation({
    summary: 'Get my tenants',
    description: 'Get all tenants I belong to with roles',
  })
  @ApiResponse({ status: 200, description: 'User tenants' })
  getMyTenants(@Req() req: any) {
    return this.usersService.findUserWithTenants(req.user.id);
  }



  @Get('pending')
  @ApiOperation({
    summary: 'Get pending users',
    description: 'Get users pending approval (Admin only)',
  })
  @ApiResponse({ status: 200, description: 'Pending users' })
  getPendingUsers() {
    return this.usersService.getPendingUsers();
  }

  @Get('locked')
  @ApiOperation({
    summary: 'Get locked users',
    description: 'Get locked users (Admin only)',
  })
  @ApiResponse({ status: 200, description: 'Locked users' })
  getLockedUsers() {
    return this.usersService.getLockedUsers();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get user by ID',
    description: 'Get user details with tenants',
  })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User found' })
  @ApiResponse({ status: 404, description: 'User not found' })
  findOne(@Param('id') id: string) {
    return this.usersService.findUserWithTenants(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update user', description: 'Update user profile' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User updated' })
  @ApiResponse({ status: 404, description: 'User not found' })
  update(@Param('id') id: string, @Body() dto: UpdateUserDto, @Req() req: any) {
    return this.usersService.updateUser(id, dto, req.user?.id);
  }

  @Post(':id/approve')
  @ApiOperation({
    summary: 'Approve user',
    description: 'Approve pending user (Admin only)',
  })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User approved' })
  approveUser(@Param('id') id: string, @Req() req: any) {
    return this.usersService.approveUser(id, req.user.id);
  }

  @Post(':id/suspend')
  @ApiOperation({
    summary: 'Suspend user',
    description: 'Suspend user account (Admin only)',
  })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User suspended' })
  suspendUser(@Param('id') id: string, @Req() req: any) {
    return this.usersService.suspendUser(id, req.user.id);
  }

  @Post(':id/activate')
  @ApiOperation({
    summary: 'Activate user',
    description: 'Activate suspended user (Admin only)',
  })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User activated' })
  activateUser(@Param('id') id: string, @Req() req: any) {
    return this.usersService.activateUser(id, req.user.id);
  }

  @Post(':id/lock')
  @ApiOperation({
    summary: 'Lock user',
    description: 'Lock user account temporarily',
  })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User locked' })
  lockUser(
    @Param('id') id: string,
    @Body() body: { duration?: number; reason?: string },
    @Req() req: any,
  ) {
    return this.usersService.lockUser(id, body.duration, body.reason);
  }

  @Post(':id/unlock')
  @ApiOperation({ summary: 'Unlock user', description: 'Unlock locked user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User unlocked' })
  unlockUser(@Param('id') id: string) {
    return this.usersService.unlockUser(id);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete user',
    description: 'Soft delete user (Super Admin only)',
  })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  remove(@Param('id') id: string) {
    return this.usersService.deleteUser(id);
  }
}
