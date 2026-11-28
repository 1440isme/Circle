import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'dotenv';

const envFile = new URL('../apps/backend/.env', import.meta.url);
const config = existsSync(envFile) ? parse(readFileSync(envFile)) : {};
const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY ?? config.IMAGEKIT_PRIVATE_KEY ?? '').trim();
const endpoint = (process.env.IMAGEKIT_URL_ENDPOINT ?? config.IMAGEKIT_URL_ENDPOINT ?? '').trim().replace(/\/+$/, '');

if (!privateKey.startsWith('private_') || !/^https:\/\/ik\.imagekit\.io\/[\w-]+$/.test(endpoint)) {
  console.error('ImageKit credentials are missing. Set IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT in apps/backend/.env.');
  process.exit(2);
}

const authorization = 'Basic ' + Buffer.from(privateKey + ':').toString('base64');
const folder = '/circle-setup-check/' + randomUUID();
const fixtures = [
  {
    name: 'probe.gif',
    mime: 'image/gif',
    data: Buffer.from('R0lGODlhAwADAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAAAwADAAAIBwABCBw4MCAAIfkEAQoAAQAsAAAAAAMAAwCBAAD/AAAAAAAAAAAACAcAAQgcODAgADs=', 'base64'),
  },
  {
    name: 'probe.zip',
    mime: 'application/zip',
    data: Buffer.from('504b0506000000000000000000000000000000000000', 'hex'),
  },
];

async function request(url, options = {}) {
  return fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) });
}

async function checkFixture(fixture) {
  const form = new FormData();
  form.append('file', new Blob([fixture.data], { type: fixture.mime }), fixture.name);
  form.append('fileName', fixture.name);
  form.append('folder', folder);
  form.append('isPrivateFile', 'true');
  form.append('useUniqueFileName', 'false');
  form.append('overwriteFile', 'false');
  let fileId;

  try {
    const uploaded = await request('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: { Authorization: authorization },
      body: form,
    });
    if (!uploaded.ok) throw new Error('upload rejected (HTTP ' + uploaded.status + ')');

    const asset = await uploaded.json();
    if (typeof asset.fileId !== 'string') throw new Error('upload did not return a file ID');
    fileId = asset.fileId;
    if (asset.filePath !== folder + '/' + fixture.name) throw new Error('unexpected upload path');

    const assetUrl = new URL(endpoint + asset.filePath);
    const unsigned = await request(assetUrl);
    await unsigned.body?.cancel();
    if (![400, 401, 403, 404].includes(unsigned.status)) throw new Error('unsigned URL did not reject the request');

    const expiry = Math.floor(Date.now() / 1000) + 120;
    const deliveryPath = (fixture.mime === 'image/gif' ? 'tr:orig-true/' : '') + asset.filePath.slice(1);
    assetUrl.pathname = new URL(endpoint + '/' + deliveryPath).pathname;
    const signature = createHmac('sha1', privateKey)
      .update(deliveryPath + expiry)
      .digest('hex');
    assetUrl.searchParams.set('ik-t', String(expiry));
    assetUrl.searchParams.set('ik-s', signature);
    const download = await request(assetUrl, { headers: { Accept: fixture.mime } });
    if (!download.ok) throw new Error('signed download rejected (HTTP ' + download.status + ')');
    if (!Buffer.from(await download.arrayBuffer()).equals(fixture.data)) {
      throw new Error('download did not match the original bytes');
    }
    console.log(fixture.name + ': private upload and signed download passed.');
  } finally {
    if (fileId) {
      const removed = await request('https://api.imagekit.io/v1/files/' + encodeURIComponent(fileId), {
        method: 'DELETE',
        headers: { Authorization: authorization },
      });
      if (!removed.ok) throw new Error('could not remove generated probe (HTTP ' + removed.status + ')');
    }
  }
}

try {
  for (const fixture of fixtures) {
    await checkFixture(fixture);
  }
} catch (error) {
  console.error('ImageKit verification failed: ' + error.message);
  process.exitCode = 1;
}
