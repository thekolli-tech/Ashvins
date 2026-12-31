import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  app.enableShutdownHooks();

  // Correlation ID + privacy-safe structured request log (never logs bodies, OTPs, or tokens)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const incomingId = req.headers['x-request-id'];
    const requestId =
      typeof incomingId === 'string' && incomingId.trim().length > 0 && incomingId.length <= 128
        ? incomingId.trim()
        : randomUUID();
    const startedAt = Date.now();
    res.setHeader('x-request-id', requestId);
    res.on('finish', () => {
      if (process.env.NODE_ENV !== 'test') {
        const entry = {
          level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
          requestId,
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          durationMs: Date.now() - startedAt,
        };
        console.log(JSON.stringify(entry));
      }
    });
    next();
  });

  const apiPrefix = process.env.API_PREFIX ?? 'api/v1';
  const port = Number(process.env.PORT ?? 3000);
  const configuredOrigins = (
    process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:5174,http://localhost:8081'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const corsOrigins = Array.from(
    new Set([
      ...configuredOrigins,
      'https://ashvins-sand.vercel.app',
      'https://jiya-one-admin.vercel.app',
      'https://jiya-one-pharmacy.vercel.app',
    ]),
  );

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
