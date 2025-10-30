import { IsOptional, IsString, IsObject, IsDateString } from 'class-validator';

export class CreateNotificationDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsObject()
  labels?: Record<string, string>;

  @IsOptional()
  @IsObject()
  annotations?: Record<string, string>;

  @IsOptional()
  @IsObject()
  commonLabels?: Record<string, string>;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @IsOptional()
  @IsString()
  generatorURL?: string;

  @IsOptional()
  @IsString()
  fingerprint?: string;

  @IsOptional()
  @IsString()
  silenceURL?: string;

  @IsOptional()
  @IsString()
  dashboardURL?: string;

  @IsOptional()
  @IsString()
  panelURL?: string;

  @IsOptional()
  @IsObject()
  values?: Record<string, number>;

  @IsOptional()
  @IsString()
  valueString?: string;
}
