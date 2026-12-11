import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import { json, urlencoded, type NextFunction, type Request, type Response } from 'express';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './common/adapters/redis-io.adapter';
import { corsOriginCallback, securityHeadersMiddleware } from './common/config/security.config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(compression({ threshold: 1024 }));
  app.enableShutdownHooks();

  const uploadJsonParser = json({
    limit: '50mb',
    verify: (_request, response) => {
      const locals = (response as Response).locals;
      if (typeof locals.uploadBodyStartedAt === 'number') {
        locals.uploadBodyMs = performance.now() - locals.uploadBodyStartedAt;
      }
    },
  });
  const defaultJsonParser = json({ limit: '2mb' });

  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.method === 'POST' && request.path === '/api/v1/storage/upload') {
      response.locals.uploadBodyStartedAt = performance.now();
      return uploadJsonParser(request, response, next);
    }
    return defaultJsonParser(request, response, next);
  });
  app.use(urlencoded({ extended: true, limit: '2mb' }));

  app.setGlobalPrefix('api/v1');

  app.enableCors({
    origin: corsOriginCallback,
    credentials: true,
    exposedHeaders: ['Server-Timing'],
  });

  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`🚀 CIRCLE Backend Modular Monolith running on http://localhost:${port}/api/v1`);
}

void bootstrap();
