import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  UseGuards,
  Res,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiCookieAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { Response } from 'express';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from 'src/common/constants/users.enum';

@ApiTags('Audit')
@Controller('audit')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth('access_token')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('logs')
  @Roles(UserRole.ADMIN, UserRole.AUDITOR, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Query audit logs' })
  @ApiQuery({ name: 'tenantId', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'actionType', required: false })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getLogs(@Query() query: any) {
    const filters = {
      ...query,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      page: query.page ? parseInt(query.page) : 1,
      limit: query.limit ? parseInt(query.limit) : 20,
    };

    const { logs, total } = await this.auditService.findAll(filters);

    return {
      logs,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }

  @Post('logs/export')
  @Roles(UserRole.ADMIN, UserRole.AUDITOR, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Export audit logs' })
  async exportLogs(@Body() filters: any, @Res() res: Response) {
    const buffer = await this.auditService.export(filters);

    const filename = `audit-logs-${new Date().toISOString()}.json`;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Post('logs/verify')
  @Roles(UserRole.AUDITOR, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Verify audit log chain integrity' })
  async verifyChain(
    @Body() body: { from_sequence: number; to_sequence: number },
  ) {
    const result = await this.auditService.verifyChain(
      body.from_sequence,
      body.to_sequence,
    );

    return {
      valid: result.valid,
      verifiedEntries: body.to_sequence - body.from_sequence + 1,
      errors: result.errors,
    };
  }
}
