import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsOptional,
  MinLength,
  MaxLength,
  Matches,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { OtpMethod } from 'src/commons/shared/enums/user.enums';
import { UserResponseDto } from 'src/modules/users/dto/user.dto';

/**
 * Basic login DTO using email + password.
 */
export class LoginDto {
  @ApiProperty({ example: "baliksjosay@gmail.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "password123" })
  @IsString()
  @MinLength(8)
  password: string;
}

/**
 * Alternative login supporting username or email.
 */
export class UnifiedLoginDto {
  @ApiPropertyOptional({
    example: "baliks.admin",
    description: "Username or email",
  })
  @IsString()
  @MinLength(3)
  username?: string;

  @ApiProperty({ example: "password123" })
  @IsString()
  @MinLength(8)
  password: string;
}

/**
 * Verifies a 6-digit OTP code.
 */
export class VerifyOtpDto {
  @ApiProperty({ example: '2f94acb7-8c4a-4f65-b33c-b06d3aefc14f' })
  @IsString()
  userId: string;

  @ApiProperty({ example: '123456', description: '6-digit OTP code' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;

  @ApiPropertyOptional({ example: '987654', description: 'Optional TOTP code' })
  @IsString()
  @IsOptional()
  totpCode?: string;
}

/**
 * Verifies a 6-digit TOTP code (e.g., from Google Authenticator).
 */
export class VerifyTotpDto {
  @ApiProperty({ example: '2f94acb7-8c4a-4f65-b33c-b06d3aefc14f' })
  @IsString()
  userId: string;

  @ApiProperty({ example: '654321', description: '6-digit TOTP code' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'TOTP code must be 6 digits' })
  totpCode: string;

  @ApiPropertyOptional({ example: '123456', description: 'Optional OTP' })
  @IsString()
  @IsOptional()
  otp?: string;
}

/**
 * Sets a new password after activation or reset.
 */
export class SetPasswordDto {
  @ApiProperty({ example: 'reset-token-uuid' })
  @IsString()
  token: string;

  @ApiProperty({
    example: 'NewStrong@Pass123',
    description:
      'Must contain uppercase, lowercase, number, and special character',
  })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  password: string;

  @ApiProperty({ example: 'NewStrong@Pass123' })
  @IsString()
  @MinLength(12)
  confirmPassword: string;
}

/**
 * Initiates a forgot password flow.
 */
export class ForgotPasswordDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;
}

/**
 * Resets a password using a token.
 */
export class ResetPasswordDto {
  @ApiProperty({ example: 'reset-token-uuid' })
  @IsString()
  token: string;

  @ApiProperty({
    example: 'NewSecure@Password123',
    description:
      'Must contain uppercase, lowercase, number and special character',
  })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  password: string;

  @ApiProperty({ example: 'NewSecure@Password123' })
  @IsString()
  confirmPassword: string;
}

/**
 * Enables TOTP-based 2FA.
 */
export class EnableTotpDto {
  @ApiProperty({ example: '123456', description: '6-digit verification code' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Verification code must be 6 digits' })
  verificationCode: string;
}

/**
 * Disables TOTP-based 2FA.
 */
export class DisableTotpDto {
  @ApiProperty({ example: 'StrongP@ssw0rd' })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({ example: '123456', description: '6-digit TOTP code' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'TOTP code must be 6 digits' })
  totpCode: string;

  @ApiPropertyOptional({ example: '2f94acb7-8c4a-4f65-b33c-b06d3aefc14f' })
  @IsString()
  @IsOptional()
  userId?: string;
}

/**
 * Changes OTP delivery method (email or phone).
 */
export class ChangeOtpMethodDto {
  @ApiProperty({ enum: OtpMethod, example: OtpMethod.EMAIL })
  @IsEnum(OtpMethod)
  method?: OtpMethod;
}

/**
 * Toggles two-factor authentication on/off.
 */
export class Toggle2FADto {
  @ApiProperty({ example: true })
  @IsBoolean()
  enabled: boolean;

  @ApiPropertyOptional({ enum: OtpMethod, example: OtpMethod.SMS })
  @IsEnum(OtpMethod)
  @IsOptional()
  method?: OtpMethod;
}

/**
 * Sends activation OTP to user contact.
 */
export class SendActivationOTPDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsString()
  @MinLength(5)
  @MaxLength(255)
  contact: string;

  @ApiProperty({ enum: OtpMethod, example: OtpMethod.EMAIL })
  @IsEnum(OtpMethod)
  type: OtpMethod;
}

/**
 * Verifies activation OTP.
 */
export class VerifyActivationOTPDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsString()
  contact: string;

  @ApiProperty({ example: '123456', description: '6-digit OTP code' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;
}

/**
 * Activates account by setting initial password.
 */
export class ActivateAccountDto {
  @ApiProperty({
    example: 'Secure@Pass2025',
    description:
      'Password must contain uppercase, lowercase, number and special character',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  password: string;
}

/**
 * Sends OTP for password reset.
 */
export class SendPasswordResetOTPDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsString()
  @MinLength(5)
  @MaxLength(255)
  contact: string;

  @ApiProperty({ enum: OtpMethod, example: OtpMethod.EMAIL })
  @IsEnum(OtpMethod)
  method: OtpMethod;
}

/**
 * Verifies OTP sent for password reset.
 */
export class VerifyPasswordResetOTPDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsString()
  contact: string;

  @ApiProperty({ example: '654321', description: '6-digit OTP code' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;
}

/**
 * Sets a new password after OTP verification.
 */
export class ResetPasswordNewDto {
  @ApiProperty({
    example: 'NewSecure@Password2025',
    description:
      'Password must contain uppercase, lowercase, number and special character',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  newPassword: string;
}

export class LoginUserResponseDto {
  @ApiProperty({ example: true, description: 'Indicates if OTP is required' })
  requiresOtp: boolean;

  @ApiProperty({ example: true, description: 'Indicates if TOTP is required' })
  requiresTotp: boolean;

  @ApiPropertyOptional({ description: 'User ID for 2FA verification' })
  userId?: string;

  @ApiPropertyOptional({ description: 'JWT access and refresh tokens' })
  tokens?: {
    accessToken: string;
    refreshToken: string;
    accessTokenExpires: Date;
    refreshTokenExpires: Date;
  };

  @ApiPropertyOptional({ description: 'User details' })
  user?: UserResponseDto;
  @ApiPropertyOptional({ example: 'Additional message about login status' })
  message?: string;
}
