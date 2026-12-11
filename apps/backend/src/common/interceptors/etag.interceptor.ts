import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import { Observable, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';

function matchesIfNoneMatch(headerValue: string | string[] | undefined, etag: string): boolean {
  if (!headerValue) return false;
  const raw = Array.isArray(headerValue) ? headerValue.join(',') : headerValue;
  const normalizedTarget = etag.replace(/^W\//, '');
  return raw
    .split(',')
    .map((part) => part.trim())
    .some((candidate) => {
      if (candidate === '*') return true;
      return candidate === etag || candidate.replace(/^W\//, '') === normalizedTarget;
    });
}

@Injectable()
export class EtagInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    if (!request || !response || (request.method !== 'GET' && request.method !== 'HEAD')) {
      return next.handle();
    }

    return next.handle().pipe(
      switchMap((body) => {
        if (body === undefined || body === null || response.headersSent) {
          return of(body);
        }

        const serialized = typeof body === 'string' ? body : JSON.stringify(body);
        const hash = createHash('sha256').update(serialized).digest('base64url');
        const etag = `W/"${hash}"`;

        response.setHeader('ETag', etag);
        if (!response.getHeader('Cache-Control')) {
          response.setHeader('Cache-Control', 'private, no-cache');
        }

        if (matchesIfNoneMatch(request.headers['if-none-match'], etag)) {
          response.status(HttpStatus.NOT_MODIFIED).end();
          return of(undefined);
        }

        return of(body);
      }),
    );
  }
}
