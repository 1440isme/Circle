jest.mock('node:dns/promises', () => ({
  lookup: jest.fn(),
}));

import { lookup } from 'node:dns/promises';
import { fetchLinkPreview } from './link-preview.util';

describe('fetchLinkPreview', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('blocks invalid, non-http, localhost, and private IP URLs', async () => {
    expect(await fetchLinkPreview('not-a-url')).toBeNull();
    expect(await fetchLinkPreview('ftp://example.com/file')).toBeNull();
    expect(await fetchLinkPreview('http://localhost:3000')).toBeNull();
    expect(await fetchLinkPreview('http://service.internal/api')).toBeNull();
    expect(await fetchLinkPreview('http://127.0.0.1/secret')).toBeNull();
    expect(await fetchLinkPreview('http://10.0.0.1/secret')).toBeNull();
    expect(await fetchLinkPreview('http://169.254.169.254/latest')).toBeNull();
    expect(await fetchLinkPreview('http://172.16.0.5/secret')).toBeNull();
    expect(await fetchLinkPreview('http://192.168.1.1/secret')).toBeNull();
    expect(await fetchLinkPreview('http://100.64.0.1/secret')).toBeNull();
    expect(await fetchLinkPreview('http://[::1]/secret')).toBeNull();

    (lookup as jest.Mock).mockResolvedValueOnce({ address: '127.0.0.1' });
    expect(await fetchLinkPreview('https://private.example.com/a')).toBeNull();

    (lookup as jest.Mock).mockRejectedValueOnce(new Error('ENOTFOUND'));
    expect(await fetchLinkPreview('https://missing.example.com/b')).toBeNull();
  });

  it('extracts OpenGraph metadata from streamed HTML and caches result', async () => {
    (lookup as jest.Mock).mockResolvedValue({ address: '93.184.216.34' });
    const html = `<html><head>
      <meta property="og:title" content="Circle &amp; Friends &#39;Live&#39;" />
      <meta content="Group chat &lt;fast&gt;" name="og:description" />
      <meta property="og:image" content="/banner.png" />
      <meta property="og:site_name" content="Circle" />
    </head><body></body></html>`;
    const encoder = new TextEncoder();
    const chunks = [encoder.encode(html)];
    let idx = 0;

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      url: 'https://www.example.com/post',
      headers: { get: () => 'text/html; charset=utf-8' },
      body: {
        getReader: () => ({
          read: async () => (idx < chunks.length ? { done: false, value: chunks[idx++] } : { done: true, value: undefined }),
          cancel: jest.fn().mockResolvedValue(undefined),
        }),
      },
    }) as any;

    const first = await fetchLinkPreview('https://www.example.com/post');
    expect(first).toEqual({
      url: 'https://www.example.com/post',
      domain: 'example.com',
      title: "Circle & Friends 'Live'",
      description: 'Group chat <fast>',
      image: 'https://www.example.com/banner.png',
      siteName: 'Circle',
    });

    // Cached call should not hit fetch again
    const second = await fetchLinkPreview('https://www.example.com/post');
    expect(second).toEqual(first);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to <title> tag via response.text() and handles non-HTML or error responses', async () => {
    (lookup as jest.Mock).mockResolvedValue({ address: '93.184.216.34' });
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      url: 'https://example.org/doc',
      headers: { get: () => 'text/html' },
      body: null,
      text: async () => '<html><head><title>Plain &#65; Title</title></head></html>',
    }) as any;

    const preview = await fetchLinkPreview('https://example.org/doc');
    expect(preview?.title).toBe('Plain A Title');

    // Non-HTML
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      url: 'https://example.org/file.pdf',
      headers: { get: () => 'application/pdf' },
      body: { cancel: jest.fn().mockResolvedValue(undefined) },
    }) as any;
    expect(await fetchLinkPreview('https://example.org/file.pdf')).toBeNull();

    // Non-ok response
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      body: { cancel: jest.fn().mockResolvedValue(undefined) },
    }) as any;
    expect(await fetchLinkPreview('https://example.org/404')).toBeNull();

    // Fetch throws
    global.fetch = jest.fn().mockRejectedValueOnce(new Error('timeout')) as any;
    expect(await fetchLinkPreview('https://example.org/timeout')).toBeNull();
  });
});
