import {
  Controller,
  Post,
  Delete,
  Get,
  Body,
  Param,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiCreatedResponse,
  ApiParam,
} from '@nestjs/swagger';
import { ApiKeysService } from '../services/apikey.service';
import { CreateApiKeyDto, ApiKeyResponseDto } from '../dto/apikey.dto';
import { FastifyRequest } from 'fastify';

@ApiTags('API Keys')
@ApiBearerAuth()
@Controller('api-keys')
export class ApiKeysController {
  constructor(private readonly svc: ApiKeysService) {}

  private user(req: FastifyRequest) {
    return req.user;
  }

  /**
   * Create a new API key for authenticated user’s tenant.
   * Returns the plain key once — store securely.
   */
  @Post()
  @ApiOperation({
    summary: 'Create API key',
    description:
      'Creates a new API key associated with the user’s tenant. The plain key is returned once and must be stored securely.',
  })
  @ApiCreatedResponse({
    description: 'API key created successfully',
    type: ApiKeyResponseDto,
  })
  async create(@Req() req: FastifyRequest, @Body() dto: CreateApiKeyDto) {
    return this.svc.createApiKey(this.user(req).id, dto);
  }

  /**
   * List all API keys owned by the authenticated user across their tenants.
   */
  @Get()
  @ApiOperation({
    summary: 'List API keys',
    description:
      'Retrieves all active API keys associated with the authenticated user’s tenants.',
  })
  @ApiOkResponse({
    description: 'List of API keys',
    type: [ApiKeyResponseDto],
  })
  async list(@Req() req: FastifyRequest) {
    return this.svc.listUserKeys(this.user(req).id);
  }

  /**
   * Revoke (delete) an API key by ID.
   */
  @Delete(':id')
  @ApiOperation({
    summary: 'Revoke API key',
    description:
      'Revokes (deletes) an existing API key belonging to the user’s tenant. Revoked keys can no longer be used.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the API key to revoke',
    example: 'b26f9c35-74df-4d9a-b1db-9d5a6c5e8d67',
  })
  @ApiOkResponse({
    description: 'API key revoked successfully',
    schema: {
      example: { message: 'API key revoked successfully' },
    },
  })
  async revoke(@Req() req: FastifyRequest, @Param('id') id: string) {
    return this.svc.revokeApiKey(this.user(req).id, id);
  }
}
