import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { validateApiEnv } from '@fireos/config';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  // Fail fast if environment is misconfigured — before binding to any port
  const env = validateApiEnv();

  const app = await NestFactory.create(AppModule, {
    logger: env.NODE_ENV === 'production' ? ['error', 'warn', 'log'] : ['error', 'warn', 'log', 'debug'],
  });

  // Security headers (CJIS: defense in depth)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
        },
      },
      hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true,
      },
    }),
  );

  // Global API prefix
  app.setGlobalPrefix('api/v1');

  // CORS — only allow configured origins
  const corsOrigins = env.CORS_ORIGINS.split(',').map((o) => o.trim());
  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  // Global validation pipe — class-validator + class-transformer
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip unknown properties
      forbidNonWhitelisted: true, // Reject requests with unknown properties
      transform: true, // Auto-transform payloads to DTO instances
      transformOptions: {
        enableImplicitConversion: false, // Explicit types only
      },
    }),
  );

  // Global exception filter — consistent error envelope
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global response transformer — consistent { data, meta } envelope
  app.useGlobalInterceptors(new TransformInterceptor());

  // OpenAPI / Swagger (disabled in production)
  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('FireOS API')
      .setDescription('Voice-native fire station management platform API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
    Logger.log('Swagger UI available at /api/docs', 'Bootstrap');
  }

  await app.listen(env.PORT);
  Logger.log(`FireOS API running on port ${env.PORT} [${env.NODE_ENV}]`, 'Bootstrap');
}

bootstrap().catch((err: unknown) => {
  Logger.error('Fatal error during bootstrap', err instanceof Error ? err.stack : String(err), 'Bootstrap');
  process.exit(1);
});
