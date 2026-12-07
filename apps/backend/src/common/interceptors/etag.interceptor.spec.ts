import { Controller, Get, Post, UseInterceptors } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EtagInterceptor } from './etag.interceptor';

@Controller('etag-test')
@UseInterceptors(EtagInterceptor)
class TestEtagController {
  @Get()
  getPayload() {
    return { success: true, items: [1, 2, 3] };
  }

  @Post()
  postPayload() {
    return { created: true };
  }
}

describe('EtagInterceptor', () => {
  it('sets weak ETag on GET and returns 304 Not Modified when If-None-Match matches', async () => {
    const module = await Test.createTestingModule({
      controllers: [TestEtagController],
    }).compile();
    const app = module.createNestApplication({ logger: false });
    try {
      await app.listen(0, '127.0.0.1');
      const baseUrl = await app.getUrl();

      const first = await fetch(`${baseUrl}/etag-test`);
      expect(first.status).toBe(200);
      const etag = first.headers.get('etag');
      expect(etag).toMatch(/^W\/"[A-Za-z0-9_-]+"$/);
      expect(await first.json()).toEqual({ success: true, items: [1, 2, 3] });

      const cached = await fetch(`${baseUrl}/etag-test`, {
        headers: { 'If-None-Match': etag! },
      });
      expect(cached.status).toBe(304);
      expect(await cached.text()).toBe('');

      const posted = await fetch(`${baseUrl}/etag-test`, { method: 'POST' });
      expect(posted.status).toBe(201);
      expect(posted.headers.get('cache-control')).toBeNull();
    } finally {
      await app.close();
    }
  });
});
