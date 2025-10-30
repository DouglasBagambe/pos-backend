import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @ApiPropertyOptional({
    description: 'The email or telephone of the user',
    example: '256789172796',
    required: false,
  })
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional({
    description: 'The email or telephone of the user',
    example: 'baliksjosay@gmail.com',
    required: false,
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({
    description: 'The Password of the user',
    example: 'password123',
    required: true,
  })
  @IsString()
  @IsOptional()
  password: string;
  required: true;
}

export class verifyCodeDto {
  @ApiProperty({
    description: 'The verification code sent to the user',
    example: '364149',
    required: true,
  })
  @IsString()
  code: string;

  @ApiProperty({
    description: 'The email of the user',
    example: 'baliksjosay@gmail.com',
    required: true,
  })
  @IsEmail()
  email: string;
}

export class ResendCodeDto {
  @ApiProperty({
    description: 'The email of the user',
    example: 'baliksjosay@gmail.com',
    required: true,
  })
  @IsEmail()
  email: string;
}