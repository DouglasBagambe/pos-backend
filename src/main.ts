import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerDocumentOptions, SwaggerModule } from '@nestjs/swagger';
import { IoAdapter } from '@nestjs/platform-socket.io';

import { Logger } from '@nestjs/common';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import helmet from '@fastify/helmet';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { readFileSync } from 'fs';
import { ResponseInterceptor } from './commons/interceptors/response.interceptor';
import { HttpExceptionFilter } from './commons/filters/http-exception.filter';

async function bootstrap() {
  try {
    const httpsOptions = {
      key: readFileSync(`${process.env.HOME}/.localhost-ssl/localhost.key`),
      cert: readFileSync(`${process.env.HOME}/.localhost-ssl/localhost.crt`),
    };

    const fastifyAdapter = new FastifyAdapter({
      logger: true,
      https: httpsOptions,
      trustProxy: true,
    });
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, fastifyAdapter);
      
    await app.register(multipart, {
      limits: {
        fileSize: 15 * 1024 * 1024, // 15 MB
        files: 10, // Maximum number of files
      },
      // attachFieldsToBody: true,
    });
    
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useLogger(['error', 'warn', 'log', 'debug', 'verbose']);

    const configService = app.get(ConfigService);
    // Enable helmet for security
    await app.register(helmet, {
      global: true, // apply to all routes
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
          scriptSrc: ["'self'", 'https:', "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          fontSrc: ["'self'", 'https:', 'data:'],
          connectSrc: ["'self'", 'wss:', 'https:'],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: [],
        },
      },
      crossOriginEmbedderPolicy: false, // if you don't need it
      crossOriginResourcePolicy: {
        policy: 'same-origin',
      },
      referrerPolicy: {
        policy: 'no-referrer',
      },
      xPoweredBy: false, // disable x-powered-by header
    });

    // static file serving
    await app.register(fastifyStatic, {
      root: path.join(__dirname, '..', 'uploads'),
      prefix: '/public/', // optional: default '/'
    });

    app.setGlobalPrefix('api');
    // Register CORS plugin for Fastify
    await app.register(cors, {
      // origin:['*'],
      origin: [
        'http://[::1]:8086',
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:8086',
        'http://localhost:5173',
        'http://localhost:5174',
        'http://10.129.2.204:8098',
        'https://10.129.2.204:8098',
        'https://wendi.web.app',
        'https://192.168.100.167:8086',
        'https://agentcommissionuat.postbank.co.ug',
        'https://agentcommission.postbank.co.ug',
      ],
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE, OPTIONS',
      allowedHeaders: 'Content-Type, Authorization',
      credentials: true,
      maxAge: 86400,
    });

    // Enable lifecycle hooks & versioning
    app.enableShutdownHooks();
    app.enableVersioning();

    // app.useLogger(["error", "warn", "log", "debug", "verbose"]);

    // Apply global exception filters

    app.getHttpAdapter().get('/health', async (req, res) => {
      res.status(200).send('API is running');
    });

    // Set global API prefix
    app.setGlobalPrefix('api');
    app.useWebSocketAdapter(new IoAdapter(app));

    // Swagger Configuration
    const config = new DocumentBuilder()
      .setTitle('Wendi Agent Commission validation API')
      .setDescription('API documentation for Wendi Agent Commission validation Application')
      .setVersion('1.0')
      .addBearerAuth()
      .addServer('https://localhost:8086')
      .addServer('https://agentcommission.postbank.co.ug')
      .addServer('https://10.129.2.204:8097')
      .addServer('http://10.129.2.204:8097')
      .addServer('https://127.0.0.1:8086')
      .addServer('https://192.168.100.185:8086')
      .build();

    const options: SwaggerDocumentOptions = {
      operationIdFactory: (controllerKey: string, methodKey: string, jsonDocumentUrl: string) =>
        methodKey,
    };
    const document = SwaggerModule.createDocument(app as any, config, options);
    SwaggerModule.setup('/api/docs', app as any, document);

    const port = configService.get<number>('PORT') || 8085;
    await app.listen(port, '0.0.0.0');

    Logger.log(`🚀 Application is running on: ${await app.getUrl()}`, 'Bootstrap');
  } catch (error) {
    Logger.error('❌ Error starting the application', error.stack, 'Bootstrap');
    process.exit(1);
  }
}

bootstrap();
