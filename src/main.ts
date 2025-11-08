import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import {
  FastifyAdapter,
  NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { ConfigService } from "@nestjs/config";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { Logger, ValidationPipe } from "@nestjs/common";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import helmet from "@fastify/helmet";
import fastifyStatic from "@fastify/static";
import { join } from "path";
import rateLimit from "@fastify/rate-limit";
import cookie from "@fastify/cookie";
import { setupSwagger } from "./config/swagger.config";
import { ResponseInterceptor } from "./commons/interceptors/response.interceptor";
import { HttpExceptionFilter } from "./commons/filters/http-exception.filter";
import { ensureLocalhostSSL } from "./commons/utils/ssl.util";

async function bootstrap() {
  try {
    const httpsOptions = await ensureLocalhostSSL();
    const fastifyAdapter = new FastifyAdapter({
      logger: true,
      https: httpsOptions,
      trustProxy: true,

    });

    const app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      fastifyAdapter,
      { cors: false, bufferLogs: true },
    );
    const config = app.get(ConfigService);

    // CORS
    const corsOrigins = config.get<string>('ALLOWED_ORIGINS', '');
    if (!corsOrigins) {
      throw new Error("CORS_ORIGIN must be set in environment variables");
    }

    await app.register(cors, {
      origin: corsOrigins.split(",").map((o) => o.trim()),
      methods: "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS",
      allowedHeaders: "Content-Type, Authorization",
      credentials: true,
      maxAge: 86400,
    });

    // Security
    await app.register(helmet, { crossOriginResourcePolicy: false });

    await app.register(rateLimit, { max: 100, timeWindow: "15 minutes" });

    // Cookies & multipart
    await app.register(cookie, {
      hook: "onRequest",
      secret: config.get<string>("COOKIE_SECRET"),
    });

    await app.register(multipart, {
      limits: { fileSize: 15 * 1024 * 1024, files: 10 },
    });
    // Static files
    await app.register(fastifyStatic, {
      root: join(__dirname, "..", "uploads"),
      prefix: "/media/",
    });
    // Global configurations
    app.setGlobalPrefix("api");
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        forbidUnknownValues: true,
      }),
    );

    app.getHttpAdapter().get("/", (req, res) => {
    // return server is healthy
    res.status(200).send("API is healthy");
    });

    // redirect '/api' to api/docs
    app.getHttpAdapter().get("/api", (req, res) => {
      res.redirect("/api/docs");
    });

    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useLogger(["error", "warn", "log", "debug", "verbose"]);
    app.useWebSocketAdapter(new IoAdapter(app));
    // Swagger
    setupSwagger(app);
    // Health check endpoint
    app.getHttpAdapter().get("/health", async (req, res) => {
      res.status(200).send("API is running");
    });

    // App listen
    const port = config.get<number>("PORT", 8086);
    await app.listen(port, "0.0.0.0");
    Logger.log(`🚀 Application running on ${await app.getUrl()}`, "Bootstrap");
  } catch (error) {
    Logger.error("❌ Error starting application", error.stack, "Bootstrap");
    console.log(error);

    process.exit(1);
  }
}

bootstrap();
