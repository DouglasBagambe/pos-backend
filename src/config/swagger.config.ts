import { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerCustomOptions, SwaggerModule } from "@nestjs/swagger";

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("BPOS API")
    .setDescription("BPOS API with approval workflows")
    .setVersion("1.0")
    .addBearerAuth({ type: "http", scheme: "bearer", bearerFormat: "JWT" })
    .addCookieAuth("access_token", {
      type: "http",
      in: "cookie",
      scheme: "bearer",
    })
    .addApiKey(
      {
        type: "apiKey",
        name: "X-AppRole-Token",
        in: "header",
      },
      "AppRole"
    )
    .addServer(process.env.API_URL || "https://localhost:8086", "Local server")
    .addServer("https://127.0.0.1:8086", "Local server")
    .build();
  
  const document = SwaggerModule.createDocument(app, config);
  const customOptions: SwaggerCustomOptions = {
    explorer: true, // Enable sidebar API explorer
    customSiteTitle: "BPOS API Docs", // Browser tab title
    swaggerUrl: "/api/docs", // Default  endpoint
    jsonDocumentUrl: "/api/docs-json", // For JSON view
    yamlDocumentUrl: "/api/docs-yaml", // For YAML view (if generated)
    useGlobalPrefix: true,
    customCss: `
      .topbar { background-color: #111827 !important; }
      .swagger-ui .topbar a span { color: #facc15 !important; font-weight: 600; }
      .opblock-summary-method { border-radius: 6px !important; }
    `,
    swaggerOptions: {
      persistAuthorization: true, // Keep JWT between reloads
      docExpansion: "list", // Default expansion style
      deepLinking: true,
      displayRequestDuration: true,
      filter: true,
      tagsSorter: "alpha",
      operationsSorter: "alpha",
      syntaxHighlight: {
        activate: true,
        theme: "monokai",
      },
    },
  };

  // ✅ Serve UI at /api/docs (with /api/docs-json for OpenAPI)
  SwaggerModule.setup("api/docs", app, document, customOptions);
}
