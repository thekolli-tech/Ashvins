import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  const apiPrefix = process.env.API_PREFIX ?? 'api/v1';
  const port = Number(process.env.PORT ?? 3000);
  const corsOrigins = (
    process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:5174,http://localhost:8081'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.setGlobalPrefix(apiPrefix);
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Jiya One API')
    .setDescription(
      'Authoritative Phase 1 backend API for Jiya One — Care, connected. (Genemax IT Solution Private Limited)',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${apiPrefix}/docs`, app, document);

  await app.listen(port);
  console.log(`Jiya One API listening on http://localhost:${port}/${apiPrefix}`);
  console.log(`OpenAPI docs available at http://localhost:${port}/${apiPrefix}/docs`);
}

bootstrap().catch((err: unknown) => {
  console.error('Failed to start Jiya One API:', err);
  process.exit(1);
});
