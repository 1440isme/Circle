import { NestFactory } from '@nestjs/core';
import { json, urlencoded, type NextFunction, type Request, type Response } from 'express';
import { AppModule } from './app.module';
import { corsOriginCallback, securityHeadersMiddleware } from './common/config/security.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.use(securityHeadersMiddleware);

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

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`🚀 CIRCLE Backend Modular Monolith running on http://localhost:${port}/api/v1`);
}

bootstrap();
