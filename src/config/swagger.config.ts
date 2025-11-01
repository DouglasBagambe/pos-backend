import { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('BPOS API')
    .setDescription(
      'BPOS API with approval workflows',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', 
        scheme: 'bearer', 
        bearerFormat: 'JWT' 
      })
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
    .addServer(process.env.API_URL || 'https://localhost:8086', 'Local server')
    .addServer('https://127.0.0.1:8086', 'Local server')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("", app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}
