import { Type } from 'class-transformer';
import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsPhoneNumber,
  MinLength,
  MaxLength,
  IsBoolean,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { OtpMethod, UserRole, UserStatus } from 'src/common/constants/users.enum';

export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(2)
  @MaxLength(255)
  firstname?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(255)
  lastname?: string;

  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(50)
  username?: string;

  @IsPhoneNumber(null)
  @IsOptional()
  phoneNumber?: string;

  @IsString()
  @IsOptional()
  authProvider?: string;
  createdBy?: string;

  @IsEnum(UserRole)
  role: UserRole;

}

export class UpdateUserDto {
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(255)
  name?: string;

  @IsPhoneNumber(null)
  @IsOptional()
  phoneNumber?: string;

  @IsBoolean()
  @IsOptional()
  otpEnabled?: boolean;

  @IsEnum(OtpMethod)
  @IsOptional()
  otpMethod?: OtpMethod;

  createdBy?: string;
}

export class ApproveUserDto {
  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;
}

export class SuspendUserDto {
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason: string;
}

export class UserFiltersDto {
  @IsEnum(UserStatus)
  @IsOptional()
  status?: UserStatus;

  @IsString()
  @IsOptional()
  authProvider?: string;

  @IsString()
  @IsOptional()
  search?: string;

  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  @IsOptional()
  page?: number;

  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  @IsOptional()
  limit?: number;
}
