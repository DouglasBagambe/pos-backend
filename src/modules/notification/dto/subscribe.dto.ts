import { IsNotEmpty, IsNumber } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SubscribeDto {
  @ApiProperty({ example: 1, description: 'The ID of the user subscribing' })
  @IsNotEmpty()
  @IsNumber()
  userId: number;

  @ApiProperty({
    example: 101,
    description: 'The ID of the topic to subscribe to',
  })
  @IsNotEmpty()
  @IsNumber()
  topicId: number;
}

export class UnSubscribeDto {
  @ApiProperty({ example: 1, description: 'The ID of the user subscribing' })
  @IsNotEmpty()
  @IsNumber()
  userId?: number;

  @ApiProperty({
    example: 101,
    description: 'The ID of the topic to subscribe to',
  })
  @IsNotEmpty()
  @IsNumber()
  topicId: number;
}
