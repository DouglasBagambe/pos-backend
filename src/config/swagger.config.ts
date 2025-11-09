import { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerCustomOptions,
  SwaggerModule,
} from '@nestjs/swagger';

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('BPOS API')
    .setDescription('BPOS API Documentation')
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .addCookieAuth('access_token', {
      type: 'http',
      in: 'cookie',
      scheme: 'bearer',
    })
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-AppRole-Token',
        in: 'header',
      },
      'AppRole',
    )
    .addServer(process.env.API_URL || 'http://localhost:8086', 'Local server')
    .addServer('http://127.0.0.1:8086', 'Local IP')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
  swaggerOptions: {
    persistAuthorization: true,
    },
});
}
