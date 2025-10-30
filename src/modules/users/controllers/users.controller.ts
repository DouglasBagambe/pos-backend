import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { UserService } from '../services/users.service';
import { CreateExtraPermissionsDto, CreateUserDto, RemovePermissionsDto, UpdateUserDto } from '../dtos/user.dto';
import { RolesGuard } from 'src/commons/guards/roles.guard';
import { Roles } from 'src/commons/decorators/roles.decorator';
import { UserRole } from 'src/commons/shared/enums/user-role.enum';
import { FastifyRequest } from 'fastify';
import { User } from '../entities/user.entity';
import { AuditCreate, AuditDelete, AuditUpdate, AuditView } from 'src/commons/decorators/audit-log.decorator';

@ApiBearerAuth()
@ApiTags('users')
@UseGuards(RolesGuard)
@Roles(
  UserRole.ADMIN,
  UserRole.SUPER_ADMIN,
  UserRole.VIEWER,
  UserRole.AUDITOR,
  UserRole.FINANCE_MANAGER,
)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new user' })
  @ApiResponse({
    status: 201,
    description: 'User created successfully.',
    type: User,
  })
  @ApiResponse({ status: 400, description: 'Bad request.' })
  @AuditCreate('USER_CREATE', 'User created a new user')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async create(@Body() createUserDto: CreateUserDto, @Req() req: FastifyRequest) {
    createUserDto.performedBy = req.user;
    const response = await this.userService.create(createUserDto);
    return {
      statusCode: 201,
      message: 'User created successfully',
      data: response,
    };
  }

  @Get()
  @ApiQuery({ name: 'from', description: 'From Date', required: false })
  @ApiQuery({ name: 'to', description: 'Date to', required: false })
  @AuditView('USER_LIST', 'User accessed user list')
  @Roles(UserRole.ADMIN, UserRole.VIEWER, UserRole.AUDITOR, UserRole.SUPER_ADMIN)
  async findAll(@Req() req: FastifyRequest, @Query() params?: any): Promise<any> {
    return await this.userService.findAll(req.user, params);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({ summary: 'Update a user by ID' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User updated successfully.',
    type: User,
  })
  @ApiResponse({ status: 404, description: 'User not found.' })
  @AuditUpdate('USER_UPDATE', 'User updated user details')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  update(
    @Param('id') id: number,
    @Body() updateUserDto: UpdateUserDto,
    @Req() req: FastifyRequest,
  ) {
    updateUserDto.lastEditedBy = req.user.id;
    return this.userService.update(id, updateUserDto, req.user, req.ip);
  }

  @ApiBearerAuth()
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update a user by ID' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User updated successfully.',
    type: User,
  })
  @ApiResponse({ status: 404, description: 'User not found.' })
  @AuditUpdate('USER_UPDATE', 'User updated user details')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  updateStatus(
    @Param('id') id: number,
    @Body('status') status: string,
    @Req() req: FastifyRequest,
  ) {
    return this.userService.updateAccountStatus(id, status, req.user, req.ip);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a user by ID' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({
    status: 200,
    description: 'User Deleted successfully.',
    type: User,
  })
  @ApiResponse({ status: 404, description: 'User not found.' })
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @AuditDelete('USER_DELETE', 'User deleted a user')
  remove(@Param('id') id: number) {
    return this.userService.remove(id);
  }

  @Post(':id/extra-permissions')
  @ApiOperation({ summary: 'Add extra permissions to a user' })
  @ApiParam({ name: 'id', type: Number })
  @AuditUpdate('USER_EXRA_PERMISSIONS', 'User added extra permissions to a user')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async addExtraPermissions(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateExtraPermissionsDto,
  ) {
    return await this.userService.addExtraPermissions(id, body.permissions);
  }

  @Delete(':id/extra-permissions')
  @ApiOperation({ summary: 'Remove extra permissions from a user' })
  @ApiParam({ name: 'id', type: Number })
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @AuditUpdate('USER', 'User removed extra permissions to a user')
  async removeExtraPermissions(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RemovePermissionsDto,
  ) {
    return await this.userService.removeExtraPermissions(id, body.permissions);
  }

  @Delete(':id/roles/:roleName')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Remove a role from user; assigns VIEWER if none left' })
  @ApiParam({ name: 'id', type: Number })
  @ApiParam({ name: 'roleName', enum: UserRole })
  @AuditDelete('USER_ROLE_REMOVE', 'User removed a role from a user')
  @UseGuards(RolesGuard)
  async removeUserRole(
    @Param('id', ParseIntPipe) id: number,
    @Param('roleName') roleName: UserRole,
  ) {
    return await this.userService.removeUserRole(id, roleName);
  }
}
