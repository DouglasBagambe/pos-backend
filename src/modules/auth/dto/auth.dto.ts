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

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;
}

export class UnifiedLoginDto {
  @IsString()
  @MinLength(3)
  username?: string;

  @IsString()
  @MinLength(8)
  password: string;
}

export class VerifyOtpDto {
  @IsString()
  userId: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;

  @IsString()
  @IsOptional()
  totpCode?: string;
}

export class VerifyTotpDto {
  @IsString()
  userId: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'TOTP code must be 6 digits' })
  totpCode: string;

  @IsString()
  @IsOptional()
  otp?: string;
}

export class SetPasswordDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(12, { message: 'Password must be at least 12 characters' })
  @MaxLength(128)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]/,
    {
      message:
        'Password must contain uppercase, lowercase, number and special character',
    },
  )
  password: string;

  @IsString()
  @MinLength(12)
  confirmPassword: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]/,
    {
      message:
        'Password must contain uppercase, lowercase, number and special character',
    },
  )
  password: string;

  @IsString()
  confirmPassword: string;
}

export class EnableTotpDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Verification code must be 6 digits' })
  verificationCode: string;
}

export class DisableTotpDto {
  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'TOTP code must be 6 digits' })
  totpCode: string;
}

export class ChangeOtpMethodDto {
  @IsEnum(OtpMethod)
  method?: OtpMethod;
}

export class Toggle2FADto {
  @IsBoolean()
  enabled: boolean;

  @IsEnum(OtpMethod)
  @IsOptional()
  method?: OtpMethod;
}

export class SendActivationOTPDto {
  @IsString()
  @MinLength(5, { message: 'Contact must be at least 5 characters' })
  @MaxLength(255)
  contact: string;

  @IsEnum(OtpMethod, {
    message: 'Type must be either email or phone',
  })
  type: OtpMethod;
}

export class VerifyActivationOTPDto {
  @IsString()
  contact: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;
}

export class ActivateAccountDto {
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  password: string;
}

export class SendPasswordResetOTPDto {
  @IsString()
  @MinLength(5, { message: 'Contact must be at least 5 characters' })
  @MaxLength(255)
  contact: string;

  @IsEnum(OtpMethod, {
    message: 'Type must be either email or phone',
  })
  method: OtpMethod;
}

export class VerifyPasswordResetOTPDto {
  @IsString()
  contact: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be 6 digits' })
  otp: string;
}

export class ResetPasswordNewDto {
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  newPassword: string;
}
