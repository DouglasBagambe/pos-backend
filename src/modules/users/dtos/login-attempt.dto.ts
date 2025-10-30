import {
  IsBoolean,
  IsDate,
  IsEmail,
  IsIP,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateLoginAttemptDto {
  @IsEmail()
  email: string;

  @IsBoolean()
  success?: boolean;

  @IsOptional()
  @IsString()
  failureReason?: string;

  @IsIP()
  ipAddress: string;

  @IsString()
  userAgent: string;

  @IsOptional()
  @IsString()
  otp?: string;

  @IsOptional()
  @IsInt()
  otpUsageCount?: number;

  @IsOptional()
  @IsBoolean()
  isOtpVerified?: boolean;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  otpExpiresAt?: Date;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  otpVerified?: Date;

  @IsOptional()
  @IsInt()
  userId?: number; 

}

export class UpdateLoginAttemptDto {
  @IsOptional()
  @IsBoolean()
  success?: boolean;

  @IsOptional()
  @IsString()
  failureReason?: string;

  // status
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  otp?: string;

  @IsOptional()
  @IsInt()
  otpUsageCount?: number;

  @IsOptional()
  @IsBoolean()
  isOtpVerified?: boolean;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  otpExpiresAt?: Date;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  otpVerified?: Date;
}