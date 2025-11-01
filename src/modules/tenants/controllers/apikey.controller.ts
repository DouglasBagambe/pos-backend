import {
  Controller,
  Post,
  Delete,
  Get,
  Body,
  Param,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import { ApiKeysService } from '../services/apikey.service';
import { CreateApiKeyDto } from '../dto/apikey.dto';
import { FastifyRequest } from 'fastify';

@ApiTags('API Keys')
@ApiBearerAuth()
@Controller('api-keys')
export class ApiKeysController {
  constructor(private readonly svc: ApiKeysService) {}

  private user(req: FastifyRequest) {
    return req.user;
  }

  @Post()
  @ApiOkResponse({
    description: 'Create a new API key (returns plain key once)',
  })
  create(@Req() req: any, @Body() dto: CreateApiKeyDto) {
    return this.svc.createApiKey(this.user(req).id, dto);
  }

  @Get()
  @ApiOkResponse({ description: 'List all your API keys' })
  list(@Req() req: any) {
    return this.svc.listUserKeys(this.user(req).id);
  }

  @Delete(':id')
  @ApiOkResponse({ description: 'Revoke an API key' })
  revoke(@Req() req: any, @Param('id') id: string) {
    return this.svc.revokeApiKey(this.user(req).id, id);
  }
}
