import { Controller, Post, Body, Get, Param, Req, UsePipes } from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { ApiTags, ApiResponse, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { SubscribeDto, UnSubscribeDto } from '../dto/subscribe.dto';
import { PublishDto } from '../dto/publish.dto';
import { SanitizeJsonPipe } from 'src/commons/pipes/sanitize-alert.pipe';
import { CreateNotificationDto } from '../dto/create-notification.dto';
import { NotificationService } from '../services/notification.service';

@ApiBearerAuth()
@ApiTags('notifications')
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}


  @Post()
  @UsePipes(SanitizeJsonPipe)
  @ApiOperation({ summary: 'Create a new notification' })
  @ApiBody({ type: CreateNotificationDto })
  async createNotification(
    @Body() createNotificationDto: CreateNotificationDto,
  ): Promise<any> {
    await this.notificationService.handleNotification(createNotificationDto);
    return {
      status: 200,
      message: 'Success',
    };
  }

  @Post('subscribe')
  @ApiOperation({ summary: 'Subscribe to a topic' })
  @ApiResponse({ status: 201, description: 'Successfully subscribed' })
  async subscribe(@Body() body: SubscribeDto, @Req() req: FastifyRequest) {
    if (!body.userId) {
      body.userId = req.user.id;
    }

    return this.notificationService.subscribe(body.userId, body.topicId);
  }

  @Post('unsubscribe')
  @ApiOperation({ summary: 'Unsubscribe from a topic' })
  @ApiResponse({ status: 200, description: 'Successfully unsubscribed' })
  async unsubscribe(@Body() body: UnSubscribeDto, @Req() req: FastifyRequest) {
    if (!body.userId) {
      body.userId = req.user.id;
    }

    return this.notificationService.unsubscribe(body.userId, body.topicId);
  }

  @Post('publish')
  @ApiOperation({ summary: 'Publish a message to a topic' })
  @ApiResponse({ status: 200, description: 'Message published successfully' })
  async publish(@Body() body: PublishDto) {
    return this.notificationService.publishMessage(body.topicId, body.message);
  }

  @Get('subscriptions/:userId')
  @ApiOperation({ summary: 'Get subscriptions for a user' })
  @ApiResponse({
    status: 200,
    description: 'Subscriptions retrieved successfully',
  })
  async getSubscriptions(@Param('userId') userId: number) {
    return this.notificationService.getSubscriptions(userId);
  }
}
