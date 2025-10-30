import { Controller, Post, Body, Query, Req, HttpStatus, HttpException } from '@nestjs/common';
import { PasswordResetService } from '../services/password-reset.service';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { FastifyRequest } from 'fastify';

@ApiTags('auth')
@Controller('auth/password')
export class PasswordResetController {
  constructor(private readonly passwordResetService: PasswordResetService) {}

  @Post('reset')
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({ status: 200, description: 'Password reset email sent' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async requestPasswordReset(@Body('email') email: string) {
    await this.passwordResetService.sendPasswordResetEmail(email);
    return { message: 'Password reset email sent' };
  }

  @Post('create')
  @ApiOperation({ summary: 'Create new password' })
  @ApiResponse({ status: 200, description: 'Password has been reset' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async resetPassword(@Query('token') token: string, @Body('newPassword') newPassword: string, @Req() req: FastifyRequest) {
    await this.passwordResetService.resetPassword(token, newPassword, req.user, req.ip);
    return { message: 'Password has been reset' };
  }

  @Post('update')
  @ApiOperation({ summary: 'Update password' })
  @ApiResponse({ status: 200, description: 'Password has been updated' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async updatePassword(
    @Req() req: FastifyRequest,
    @Body('oldPassword') oldPassword: string,
    @Body('newPassword') newPassword: string,
  ) {

    try {
      await this.passwordResetService.updatePassword(req.user, oldPassword, newPassword, req.user, req.ip, true);
      return {
        message: 'Password has been updated',
        statusCode: HttpStatus.CREATED,
      };
    } catch (e) {
      throw new HttpException('Password could not be updated', HttpStatus.BAD_REQUEST);
    }
  }
}
