import {
  Controller,
  Post,
  Body,
  Get,
  Req,
  HttpStatus,
  HttpException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { LoginDto, ResendCodeDto, verifyCodeDto } from '../dto/login.dto';
import { User } from 'src/modules/users/entities/user.entity';
import { FastifyRequest } from 'fastify';
import { Public } from 'src/commons/decorators/public.decorator';
import { AuditGuard } from 'src/commons/guards/audit.guard';
import { AuthService } from '../services/auth.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @UseGuards(AuditGuard)
  @ApiOperation({ summary: 'Log in a user' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, description: 'User logged in successfully.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  async login(@Body() loginDto: LoginDto, @Req() req: FastifyRequest): Promise<any> {
    try {
      await this.authService.login(loginDto, req.ip, req.headers['user-agent'] as string);

      return true
    } catch (error) {
      console.log(error);
      throw new HttpException(error.message, HttpStatus.UNAUTHORIZED);
    }
  }

  @Post('verify-code')
  @Public()
  @UseGuards(AuditGuard)
  @ApiOperation({ summary: 'Verify OTP code' })
  @ApiBody({ type: verifyCodeDto })
  @ApiResponse({ status: 200, description: 'OTP verified in successfully.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  async verifyCode(@Body() verifyCodeDto: verifyCodeDto, @Req() req: FastifyRequest): Promise<any> {
    try {
      const data = await this.authService.verifyOTP(verifyCodeDto);

      return {
        message: 'OTP Verified successfully',
        statusCode: HttpStatus.OK,
        data,
      };
    } catch (error) {
      console.log(error);

      throw new HttpException(error.message, HttpStatus.UNAUTHORIZED);
    }
  }

  // resend OTP

  @Post('resend-otp')
  @Public()
  @UseGuards(AuditGuard)
  @ApiOperation({ summary: 'Resend OTP code' })
  @ApiBody({ type: ResendCodeDto })
  @ApiResponse({ status: 200, description: 'OTP sent in successfully.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  async resendCode(@Body() resendCodeDto: ResendCodeDto, @Req() req: FastifyRequest): Promise<any> {
    try {
      await this.authService.sendOTPToUser(resendCodeDto.email);

      return {
        message: 'OTP sent successfully',
        statusCode: HttpStatus.OK,
      };
    } catch (error) {
      console.log(error);

      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get('logout')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout a user' })
  @ApiResponse({ status: 200, description: 'User logged out successfully.' })
  @ApiResponse({ status: 401, description: 'Unauthorized.' })
  async logout(@Req() req: FastifyRequest): Promise<any> {
    try {
      return await this.authService.logout(req.user.id);
    } catch (error) {
      throw new HttpException(error.message, HttpStatus.UNAUTHORIZED);
    }
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get loggedin user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile returned successfully.',
    type: User,
  })
  @ApiResponse({ status: 404, description: 'User not found.' })
  findMe(@Req() req: FastifyRequest) {
    req.user.roles = req.user.roles.map(role => role.name);
    return req.user;
  }
}
