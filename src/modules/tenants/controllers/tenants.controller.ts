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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { TenantService } from '../services/tenant.service';
import {
  CreateTenantDto,
  UpdateTenantDto,
  FilterTenantDto,
  SuspendTenantDto,
} from '../dto/tenant.dto';
import {
  TenantResponseDto,
  PaginatedTenantResponseDto,
  TenantStatisticsResponseDto,
} from '../dto/responses/tenant-responses.dto';
import { JwtAuthGuard } from 'src/commons/guards/jwt-auth.guard';
import { GetCurrentUser } from 'src/commons/decorators/current-user.decorator';
import { User } from 'src/modules/users/entities/user.entity';

@ApiTags('Tenants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new tenant',
    description:
      'Creates a new tenant organization. Only accessible by SUPER_ADMIN or OWNER users.',
  })
  @ApiBody({ type: CreateTenantDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Tenant created successfully',
    type: TenantResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Domain already exists',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid input data',
  })
  async create(
    @Body() createTenantDto: CreateTenantDto,
    @GetCurrentUser() user: User,
  ): Promise<TenantResponseDto> {
    return await this.tenantService.create(createTenantDto, user.id);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all tenants',
    description: 'Retrieve a paginated list of tenants with optional filters',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tenants retrieved successfully',
    type: PaginatedTenantResponseDto,
  })
  async findAll(
    @Query() filterDto: FilterTenantDto,
  ): Promise<PaginatedTenantResponseDto> {
    return await this.tenantService.findAll(filterDto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get tenant by ID',
    description: 'Retrieve detailed information about a specific tenant',
  })
  @ApiParam({
    name: 'id',
    description: 'Tenant UUID',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tenant retrieved successfully',
    type: TenantResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Tenant not found',
  })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TenantResponseDto> {
    return await this.tenantService.findById(id);
  }

  @Get('domain/:domain')
  @ApiOperation({
    summary: 'Get tenant by domain',
    description: 'Retrieve tenant information using their custom domain',
  })
  @ApiParam({
    name: 'domain',
    description: 'Tenant domain',
    example: 'acme.example.com',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tenant retrieved successfully',
    type: TenantResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Tenant not found',
  })
  async findByDomain(
    @Param('domain') domain: string,
  ): Promise<TenantResponseDto> {
    return await this.tenantService.findByDomain(domain);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Update tenant',
    description:
      'Update tenant information. Only accessible by tenant admins or SUPER_ADMIN.',
  })
  @ApiParam({
    name: 'id',
    description: 'Tenant UUID',
  })
  @ApiBody({ type: UpdateTenantDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tenant updated successfully',
    type: TenantResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Tenant not found',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Domain already exists',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateTenantDto: UpdateTenantDto,
    @GetCurrentUser() user: User,
  ): Promise<TenantResponseDto> {
    return await this.tenantService.update(id, updateTenantDto, user.id);
  }

  @Put(':id/activate')
  @ApiOperation({
    summary: 'Activate tenant',
    description: 'Activate a suspended or pending tenant',
  })
  @ApiParam({
    name: 'id',
    description: 'Tenant UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tenant activated successfully',
    type: TenantResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Tenant is already active',
  })
  async activate(
    @Param('id', ParseUUIDPipe) id: string,
    @GetCurrentUser() user: User,
  ): Promise<TenantResponseDto> {
    return await this.tenantService.activate(id, user.id);
  }

  @Put(':id/suspend')
  @ApiOperation({
    summary: 'Suspend tenant',
    description: 'Suspend a tenant with a reason',
  })
  @ApiParam({
    name: 'id',
    description: 'Tenant UUID',
  })
  @ApiBody({ type: SuspendTenantDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tenant suspended successfully',
    type: TenantResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Tenant is already suspended',
  })
  async suspend(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() suspendDto: SuspendTenantDto,
    @GetCurrentUser() user: User,
  ): Promise<TenantResponseDto> {
    return await this.tenantService.suspend(id, suspendDto, user.id);
  }

  @Put(':id/verify')
  @ApiOperation({
    summary: 'Verify tenant',
    description: 'Mark a tenant as verified. Only accessible by SUPER_ADMIN.',
  })
  @ApiParam({
    name: 'id',
    description: 'Tenant UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tenant verified successfully',
    type: TenantResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Tenant is already verified',
  })
  async verify(
    @Param('id', ParseUUIDPipe) id: string,
    @GetCurrentUser() user: User,
  ): Promise<TenantResponseDto> {
    return await this.tenantService.verify(id, user.id);
  }

  @Get(':id/statistics')
  @ApiOperation({
    summary: 'Get tenant statistics',
    description: 'Retrieve statistical information about a tenant',
  })
  @ApiParam({
    name: 'id',
    description: 'Tenant UUID',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Statistics retrieved successfully',
    type: TenantStatisticsResponseDto,
  })
  async getStatistics(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TenantStatisticsResponseDto> {
    return await this.tenantService.getStatistics(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft delete tenant',
    description: 'Soft delete a tenant. Only accessible by SUPER_ADMIN.',
  })
  @ApiParam({
    name: 'id',
    description: 'Tenant UUID',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Tenant deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Tenant not found',
  })
  async softDelete(
    @Param('id', ParseUUIDPipe) id: string,
    @GetCurrentUser() user: User,
  ): Promise<void> {
    await this.tenantService.softDelete(id, user.id);
  }
}
