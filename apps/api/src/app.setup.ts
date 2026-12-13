import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';

export async function createApp(env: Env): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(env), {
    rawBody: true, // needed to verify webhook signatures
    logger: env.NODE_ENV === 'test' ? false : ['log', 'warn', 'error'],
  });
  app.set('trust proxy', 1); // real client IP behind the host's load balancer, for rate limits
  app.useBodyParser('json', { limit: '100kb' });
  app.use(helmet({ contentSecurityPolicy: env.SWAGGER_ENABLED ? false : undefined }));
  // Bearer tokens only (no cookies), so there is no CSRF surface.
  app.enableCors({
    origin: env.WEB_ORIGIN.split(',').map((o) => o.trim().replace(/\/+$/, '')),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['authorization', 'content-type'],
    maxAge: 86_400,
  });
  app.enableShutdownHooks();
  if (env.SWAGGER_ENABLED) {
    const config = new DocumentBuilder().setTitle('SARANJOM API').setVersion('0.1.0').addBearerAuth().build();
    SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
  }
  return app;
}
