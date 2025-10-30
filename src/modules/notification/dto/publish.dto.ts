// src/notification/dto/publish.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class PublishDto {
  @ApiProperty({
    example: 101,
    description: 'The ID of the topic to publish to',
  })
  @IsNotEmpty()
  @IsNumber()
  topicId: number;

  @ApiProperty({
    example: 'This is a test message',
    description: 'The message to be published',
  })
  @IsNotEmpty()
  @IsString()
  message: string;
}
