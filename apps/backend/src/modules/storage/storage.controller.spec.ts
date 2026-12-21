import { BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PassThrough } from 'node:stream';
import { StorageController } from './storage.controller';

describe('StorageController', () => {
  let ctrl: StorageController;
  let storageService: any;
  let imageKit: any;
  let cloudinaryVideo: any;

  beforeEach(() => {
    storageService = {
      getPresignedUploadUrl: jest.fn().mockResolvedValue({ uploadUrl: 'https://upload', key: 'k1' }),
      saveDirectUpload: jest.fn().mockResolvedValue({ url: '/raw/k1', key: 'k1' }),
      getLocalFile: jest.fn(),
    };
    imageKit = {
      enabled: false,
      checkMembership: jest.fn().mockResolvedValue(undefined),
      assertCircleMember: jest.fn().mockResolvedValue(undefined),
      prepareVideoForStorage: jest.fn().mockResolvedValue({ buffer: Buffer.from('vid'), fileName: 'v.mp4', contentType: 'video/mp4' }),
      upload: jest.fn().mockImplementation((_u: any, _d: any, _b: any, _l: any, timing: any) => {
        if (timing) {
          timing.imageKitMs = 12.3;
          timing.verificationMs = 4.5;
          timing.reused = true;
        }
        return Promise.resolve({ url: 'https://ik.example.com/m.jpg', key: 'm.jpg' });
      }),
      resolveMomentMedia: jest.fn().mockResolvedValue('https://ik.example.com/signed.jpg'),
      getDeliveryUrl: jest.fn().mockResolvedValue('https://ik.example.com/att.jpg'),
      resolveMediaUrl: jest.fn().mockResolvedValue('https://ik.example.com/tr:w-200,q-75/att.jpg'),
      resolveMediaBatch: jest.fn().mockResolvedValue({
        '/api/v1/storage/circle-attachments/c1/a.jpg': 'https://ik.example.com/tr:w-200,q-75/a.jpg',
      }),
    };
    cloudinaryVideo = {
      enabled: false,
      uploadVideo: jest.fn().mockResolvedValue({ url: 'https://res.cloudinary.com/v.mp4', key: 'v.mp4' }),
    };
    ctrl = new StorageController(storageService, imageKit, cloudinaryVideo);
  });

  it('generates presigned URLs and checks membership when ImageKit enabled', async () => {
    imageKit.enabled = true;
    const res = await ctrl.getPresignedUrl('u1', { folder: 'attachments', circleId: 'c1', fileName: 'a.png', contentType: 'image/png', fileSize: 100 } as any, 'en');
    expect(res.success).toBe(true);
    expect(imageKit.checkMembership).toHaveBeenCalledWith('u1', 'c1', 'en');
  });

  it('validates directUpload inputs and handles local, ImageKit, and Cloudinary paths', async () => {
    await expect(ctrl.directUpload('u1', { base64Data: '', folder: 'avatars', fileName: 'a.png', contentType: 'image/png' } as any)).rejects.toThrow(BadRequestException);
    await expect(ctrl.directUpload('u1', { base64Data: 'data:image/png;base64,', folder: 'avatars', fileName: 'a.png', contentType: 'image/png' } as any)).rejects.toThrow(BadRequestException);
    await expect(ctrl.directUpload('u1', { base64Data: Buffer.from('x').toString('base64'), squareMoment: true, folder: 'moments', fileName: 'm.png', contentType: 'image/png' } as any)).rejects.toThrow(ServiceUnavailableException);

    // Local fallback
    const localRes = await ctrl.directUpload('u1', { base64Data: 'data:image/png;base64,aGVsbG8=', folder: 'avatars', fileName: 'a.png', contentType: 'image/png' } as any, 'en');
    expect(localRes.data.key).toBe('k1');

    // ImageKit with Server-Timing header
    imageKit.enabled = true;
    const setHeader = jest.fn();
    const ikRes = await ctrl.directUpload(
      'u1',
      { base64Data: 'aGVsbG8=', folder: 'moments', fileName: 'm.jpg', contentType: 'image/jpeg' } as any,
      'en',
      { locals: { uploadBodyMs: 2.1 }, setHeader } as any,
    );
    expect(ikRes.data.key).toBe('m.jpg');
    expect(setHeader).toHaveBeenCalledWith('Server-Timing', expect.stringContaining('imagekit;dur='));

    // Cloudinary video upload
    cloudinaryVideo.enabled = true;
    const vidRes = await ctrl.directUpload(
      'u1',
      { base64Data: 'aGVsbG8=', folder: 'attachments', circleId: 'c1', fileName: 'clip.mp4', contentType: 'video/mp4' } as any,
      'en',
    );
    expect(imageKit.assertCircleMember).toHaveBeenCalledWith('u1', 'c1', 'en');
    expect(vidRes.data.key).toBe('v.mp4');

    // Voice audio .webm upload must NOT route to Cloudinary video transcoder
    cloudinaryVideo.uploadVideo.mockClear();
    const voiceRes = await ctrl.directUpload(
      'u1',
      { base64Data: 'aGVsbG8=', folder: 'attachments', circleId: 'c1', fileName: 'voice-1.webm', contentType: 'audio/webm;codecs=opus' } as any,
      'en',
    );
    expect(cloudinaryVideo.uploadVideo).not.toHaveBeenCalled();
    expect(voiceRes.data.key).toBe('m.jpg');
  });

  it('resolves moment delivery and circle attachment URLs', async () => {
    await expect(ctrl.getMomentDelivery('u1', 'c1', 123 as any)).rejects.toThrow(BadRequestException);
    expect((await ctrl.getMomentDelivery('u1', 'c1', 'photo.jpg', undefined, undefined, 'en')).data.url).toBe('https://ik.example.com/signed.jpg');
    expect((await ctrl.getCircleAttachment('u1', 'c1', 'obj.jpg', 'thumb', 'en')).data.url).toBe('https://ik.example.com/att.jpg');
    expect(imageKit.getDeliveryUrl).toHaveBeenCalledWith('u1', 'c1', 'obj.jpg', 'en', 'thumb');
  });

  it('resolves single and batch media URLs with variant support (D5/F1)', async () => {
    await expect(ctrl.resolveMedia('u1', '', 'thumb')).rejects.toThrow(BadRequestException);
    const single = await ctrl.resolveMedia('u1', '/api/v1/storage/circle-attachments/c1/a.jpg', 'thumb', 'c1', 'en');
    expect(single.data.url).toBe('https://ik.example.com/tr:w-200,q-75/att.jpg');

    await expect(ctrl.resolveMediaBatch('u1', { urls: 'bad' as any })).rejects.toThrow(BadRequestException);
    const batch = await ctrl.resolveMediaBatch('u1', {
      urls: ['/api/v1/storage/circle-attachments/c1/a.jpg'],
      variant: 'thumb',
      circleId: 'c1',
    }, 'en');
    expect(batch.data.resolved['/api/v1/storage/circle-attachments/c1/a.jpg']).toBe(
      'https://ik.example.com/tr:w-200,q-75/a.jpg',
    );
  });

  it('serves raw local media with HEAD, Range, invalid Range, and attachment disposition', async () => {
    storageService.getLocalFile.mockReturnValueOnce(null);
    await expect(ctrl.getRawMedia({ params: { key: 'missing' } } as any, {} as any)).rejects.toThrow(NotFoundException);

    const tmpFile = path.join(os.tmpdir(), `circle-storage-test-${Date.now()}.txt`);
    fs.writeFileSync(tmpFile, '0123456789');
    try {
      // Invalid range -> 416
      storageService.getLocalFile.mockReturnValueOnce({ path: tmpFile, size: 10, contentType: 'application/pdf' });
      const res416: any = { setHeader: jest.fn(), status: jest.fn(), end: jest.fn() };
      await ctrl.getRawMedia({ params: { key: 'doc.pdf' }, headers: { range: 'bytes=50-60' }, method: 'GET' } as any, res416);
      expect(res416.status).toHaveBeenCalledWith(416);
      expect(res416.setHeader).toHaveBeenCalledWith('Content-Disposition', 'attachment');

      // HEAD with valid range -> 206
      storageService.getLocalFile.mockReturnValueOnce({ path: tmpFile, size: 10, contentType: 'image/png' });
      const resHead: any = { setHeader: jest.fn(), status: jest.fn(), end: jest.fn() };
      await ctrl.getRawMedia({ params: { key: 'a.png' }, headers: { range: 'bytes=0-3' }, method: 'HEAD' } as any, resHead);
      expect(resHead.status).toHaveBeenCalledWith(206);
      expect(resHead.setHeader).toHaveBeenCalledWith('Content-Length', 4);

      // GET with suffix range -> streams bytes
      storageService.getLocalFile.mockReturnValueOnce({ path: tmpFile, size: 10, contentType: 'image/png' });
      const sink = new PassThrough();
      const chunks: Buffer[] = [];
      sink.on('data', (c) => chunks.push(c));
      (sink as any).setHeader = jest.fn();
      (sink as any).status = jest.fn();
      await ctrl.getRawMedia({ params: { key: 'a.png' }, headers: { range: 'bytes=-4' }, method: 'GET' } as any, sink as any);
      expect(Buffer.concat(chunks).toString()).toBe('6789');
    } finally {
      fs.rmSync(tmpFile, { force: true });
    }
  });
});
