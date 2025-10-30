// audit.controller.ts
import {
  Controller,
  Get,
  Query,
  Param,
  Post,
  Body,
  UseGuards,
  ParseIntPipe,
  ParseUUIDPipe,
  DefaultValuePipe,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { IPaginationOptions, Pagination } from 'nestjs-typeorm-paginate';
import { FastifyRequest } from 'fastify'
import { Roles } from 'src/commons/decorators/roles.decorator';
import { UserRole } from 'src/commons/shared/enums/user-role.enum';
import { ExportAuditLogsDto } from './dto/audit-logs.dto';
import { AuditLogResponseDto } from './dto/auditlog-response.dto';
import { AuditStatisticsDto } from './dto/audit-statistics.dto';
import { AuditActionEnum } from 'src/commons/shared/enums/audit.enums';
import { RolesGuard } from 'src/commons/guards/roles.guard';
import { AuditService } from './audit.service';

@ApiTags('audit')
@Controller('audit')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'Get paginated audit logs' })
  @ApiResponse({
    status: 200,
    description: 'Audit logs retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page' })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async getAuditLogs(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<Pagination<AuditLogResponseDto>> {
    const options: IPaginationOptions = { page, limit };
    return this.auditService.getAuditLogs(options);
  }

  @Get('user')
  @ApiOperation({ summary: 'Get audit logs by user' })
  @ApiParam({ name: 'username', description: 'UserId to filter by' })
  @ApiResponse({
    status: 200,
    description: 'User audit logs retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async getAuditLogsByUser(
    @Query('email') email: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<Pagination<AuditLogResponseDto>> {
    const options: IPaginationOptions = { page, limit };
    return this.auditService.getAuditLogsByUser(email, options);
  }

  @Get('entity/:entityType/:entityId')
  @ApiOperation({ summary: 'Get audit logs by entity' })
  @ApiParam({ name: 'entityType', description: 'Type of entity' })
  @ApiParam({ name: 'entityId', description: 'ID of entity' })
  @ApiResponse({
    status: 200,
    description: 'Entity audit logs retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async getAuditLogsByEntity(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<Pagination<AuditLogResponseDto>> {
    const options: IPaginationOptions = { page, limit };
    return this.auditService.getAuditLogsByEntity(entityType, entityId, options);
  }

  @Get('action/:action')
  @ApiOperation({ summary: 'Get audit logs by action' })
  @ApiParam({ name: 'action', enum: AuditActionEnum, description: 'Action to filter by' })
  @ApiResponse({
    status: 200,
    description: 'Action audit logs retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async getAuditLogsByAction(
    @Param('action') action: AuditActionEnum,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<Pagination<AuditLogResponseDto>> {
    const options: IPaginationOptions = { page, limit };
    return this.auditService.getAuditLogsByAction(action, options);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search audit logs' })
  @ApiQuery({ name: 'q', description: 'Search term' })
  @ApiResponse({
    status: 200,
    description: 'Search results retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async searchAuditLogs(
    @Query('q') searchTerm: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<Pagination<AuditLogResponseDto>> {
    const options: IPaginationOptions = { page, limit };
    return this.auditService.searchAuditLogs(searchTerm, options);
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get audit statistics' })
  @ApiResponse({
    status: 200,
    description: 'Audit statistics retrieved successfully',
    type: AuditStatisticsDto,
  })
  @Roles(UserRole.ADMIN)
  async getAuditStatistics(): Promise<AuditStatisticsDto> {
    return this.auditService.getAuditStatistics();
  }

  @Get('security-events')
  @ApiOperation({ summary: 'Get security events' })
  @ApiResponse({
    status: 200,
    description: 'Security events retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  async getSecurityEvents(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<Pagination<AuditLogResponseDto>> {
    const options: IPaginationOptions = { page, limit };
    return this.auditService.getSecurityEvents(options);
  }

  @Get('failed-logins/:username')
  @ApiOperation({ summary: 'Get recent failed logins for user' })
  @ApiParam({ name: 'username', description: 'Username to check' })
  @ApiQuery({ name: 'hours', required: false, type: Number, description: 'Hours to look back' })
  @ApiResponse({
    status: 200,
    description: 'Failed logins retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async getRecentFailedLogins(
    @Param('username') username: string,
    @Query('hours', new DefaultValuePipe(24), ParseIntPipe) hours: number,
  ): Promise<AuditLogResponseDto[]> {
    return this.auditService.getRecentFailedLogins(username, hours);
  }

  @Get('login-attempts/ip/:ipAddress')
  @ApiOperation({ summary: 'Get login attempts by IP address' })
  @ApiParam({ name: 'ipAddress', description: 'IP address to check' })
  @ApiQuery({ name: 'hours', required: false, type: Number, description: 'Hours to look back' })
  @ApiResponse({
    status: 200,
    description: 'Login attempts retrieved successfully',
    type: AuditLogResponseDto,
    isArray: true,
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async getLoginAttemptsByIp(
    @Param('ipAddress') ipAddress: string,
    @Query('hours', new DefaultValuePipe(24), ParseIntPipe) hours: number,
  ): Promise<AuditLogResponseDto[]> {
    return this.auditService.getLoginAttemptsByIp(ipAddress, hours);
  }

  @Get('failed-login-count/:username')
  @ApiOperation({ summary: 'Get failed login count for user' })
  @ApiParam({ name: 'username', description: 'Username to check' })
  @ApiQuery({ name: 'hours', required: false, type: Number, description: 'Hours to look back' })
  @ApiResponse({
    status: 200,
    description: 'Failed login count retrieved successfully',
    schema: { type: 'object', properties: { count: { type: 'number' } } },
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async getFailedLoginCount(
    @Param('username') username: string,
    @Query('hours', new DefaultValuePipe(24), ParseIntPipe) hours: number,
  ): Promise<{ count: number }> {
    const count = await this.auditService.getFailedLoginCount(username, hours);
    return { count };
  }

  @Post('export')
  @ApiOperation({ summary: 'Export audit logs' })
  @ApiResponse({
    status: 200,
    description: 'Export initiated successfully',
    schema: { type: 'object', properties: { filename: { type: 'string' } } },
  })
  @Roles('AUDITOR', 'ADMIN', 'SUPER_ADMIN')
  async exportAuditLogs(@Body() exportDto: ExportAuditLogsDto): Promise<{ filename: string }> {
    const filename = await this.auditService.exportAuditLogs(
      exportDto.startDate,
      exportDto.endDate,
    );
    return { filename };
  }

  @Post('mark-failed/:auditId')
  @ApiOperation({ summary: 'Mark audit event as failed' })
  @ApiParam({ name: 'auditId', description: 'Audit log ID' })
  @ApiResponse({ status: 200, description: 'Audit event marked as failed successfully' })
  @Roles('ADMIN', 'SUPER_ADMIN')
  async markAuditEventAsFailed(
    @Param('auditId', ParseUUIDPipe) auditId: number,
    @Body('errorMessage') errorMessage: string,
  ): Promise<{ message: string }> {
    await this.auditService.markAuditEventAsFailed(auditId, errorMessage);
    return { message: 'Audit event marked as failed successfully' };
  }

  @Post('cleanup')
  @ApiOperation({ summary: 'Clean old audit logs' })
  @ApiResponse({ status: 200, description: 'Cleanup initiated successfully' })
  @Roles(UserRole.ADMIN)
  async cleanOldAuditLogs(
    @Body('retentionDays', ParseIntPipe) retentionDays: number,
  ): Promise<{ message: string }> {
    await this.auditService.cleanOldAuditLogs(retentionDays);
    return { message: `Cleanup initiated for logs older than ${retentionDays} days` };
  }

}
