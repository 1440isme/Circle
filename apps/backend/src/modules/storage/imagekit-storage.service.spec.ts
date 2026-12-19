import { BadRequestException, ForbiddenException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { directUploadSchema, parseCircleAttachment } from '@circle/shared';
import { PrismaService } from '../../database/prisma.service';
import { ImageKitStorageService, mapMomentMedia } from './imagekit-storage.service';

describe(ImageKitStorageService.name, () => {
  const objectName = '22222222-2222-4222-8222-222222222222.gif';
  const endpoint = 'https://ik.imagekit.io/example';
  const findFirst = jest.fn();
  const momentFindMany = jest.fn();
  const stagedUpload = { upsert: jest.fn(), updateMany: jest.fn() };
  const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 8, 2, 208, 2, 208, 1, 1, 0x11, 0]);
  const prisma = {
    circleMember: { findFirst },
    moment: { findMany: momentFindMany },
    momentProcessingFile: stagedUpload,
  } as unknown as PrismaService;
  let service: ImageKitStorageService;

  beforeEach(() => {
    findFirst.mockReset();
    const values: Record<string, string> = {
      IMAGEKIT_CIRCLE_ATTACHMENTS_ENABLED: 'true',
      IMAGEKIT_URL_ENDPOINT: endpoint,
      IMAGEKIT_PRIVATE_KEY: 'private_' + 'unit-test',
    };
    const config = new ConfigService();
    jest.spyOn(config, 'get').mockImplementation((key: string) => values[key]);
    service = new ImageKitStorageService(config, prisma);
  });

  it('blocks upload and signed-link requests from nonmembers', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.upload('outsider', {
      folder: 'attachments', circleId: 'circle123', fileName: 'document.pdf',
      contentType: 'application/pdf', base64Data: '',
    }, Buffer.from('%PDF'), 'en')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getDeliveryUrl('outsider', 'circle123', objectName, 'en'))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('checks current circle membership before issuing an expiring link to the original GIF', async () => {
    findFirst.mockResolvedValue({ id: 'membership' });
    const url = new URL(await service.getDeliveryUrl('member', 'circle123', objectName, 'en'));
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        circleId: 'circle123',
        userId: 'member',
        status: 'ACTIVE',
        circle: { deletedAt: null },
      },
      select: { id: true },
    });
    expect(url.origin).toBe('https://ik.imagekit.io');
    expect(url.pathname).toBe('/example/tr:orig-true/circle/attachments/circle123/' + objectName);
    expect(Number(url.searchParams.get('ik-t')) * 1000 - Date.now()).toBeLessThanOrEqual(300000);
    expect(url.searchParams.get('ik-s')).toMatch(/^[a-f0-9]{40}$/);
  });

  it('issues an expiring tr:orig-true link for .webm voice attachments so ImageKit skips video transforms', async () => {
    findFirst.mockResolvedValue({ id: 'membership' });
    const voiceObject = '33333333-3333-4333-8333-333333333333.webm';
    const url = new URL(await service.getDeliveryUrl('member', 'circle123', voiceObject, 'en'));
    expect(url.pathname).toBe('/example/tr:orig-true/circle/attachments/circle123/' + voiceObject);
  });

  it('rejects malformed attachment paths before checking membership', async () => {
    expect(parseCircleAttachment('/api/v1/storage/circle-attachments/circle123/' + objectName + '?foo')).toBeNull();
    await expect(service.getDeliveryUrl('member', 'circle123', '../' + objectName, 'en'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('returns the stored square image', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(async (_url, options) => {
        const form = options?.body as FormData;
        expect(JSON.parse(String(form.get('transformation')))).toEqual({
          pre: 'w-720,h-720,c-maintain_ratio',
        });
        return Response.json({
          fileId: 'new-asset',
          filePath: `${form.get('folder')}/${form.get('fileName')}`,
        });
      })
      .mockResolvedValueOnce(Response.json({ width: 720, height: 720, size: 512 }));
    try {
      const result = await service.upload('owner', {
        folder: 'moments', fileName: 'photo.jpg', contentType: 'image/jpeg', base64Data: '', squareMoment: true,
      }, Buffer.from('capture'), 'en');
      expect(result.publicUrl).toContain('/storage/private-media/moments/owner/');
      expect(result.fileSize).toBe(512);
      expect(fetchMock.mock.calls[1]?.[0]).toBe('https://api.imagekit.io/v1/files/new-asset/metadata');
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('stages an original MOV as ready even when an older client requests a square asset', async () => {
    stagedUpload.upsert.mockResolvedValue({ id: 'staged-video' });
    stagedUpload.updateMany.mockClear().mockResolvedValue({ count: 1 });
    const upload = jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const form = options?.body as FormData;
      expect(form.has('transformation')).toBe(false);
      return Response.json({
        fileId: 'video',
        filePath: form.get('folder') + '/' + form.get('fileName'),
        width: 1920,
        height: 1080,
      });
    });
    try {
      const result = await service.upload('owner', {
        folder: 'moments', fileName: 'clip.mov', contentType: 'video/quicktime', base64Data: '',
        squareMoment: true, momentDraftId: 'draft', momentPart: 'main',
      }, Buffer.from('video'), 'en');
      expect(result.publicUrl).toMatch(/\.mov$/);
      expect(upload).toHaveBeenCalledTimes(1);
      expect(stagedUpload.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
        data: expect.objectContaining({ status: 'READY' }),
      }));
    } finally {
      upload.mockRestore();
    }
  });

  it('accepts a staged video without the square-image flag only as the main Moment file', () => {
    const upload = {
      folder: 'moments', fileName: 'clip.mov', contentType: 'video/quicktime', base64Data: 'AA==',
      momentDraftId: '22222222-2222-4222-8222-222222222222', momentPart: 'main',
    };
    expect(directUploadSchema.safeParse(upload).success).toBe(true);
    expect(directUploadSchema.safeParse({ ...upload, momentPart: 'pip' }).success).toBe(false);
    expect(directUploadSchema.safeParse({ ...upload, folder: 'albums' }).success).toBe(false);
    expect(directUploadSchema.safeParse({ ...upload, fileName: 'photo.jpg', contentType: 'image/jpeg' }).success).toBe(false);
  });

  it('skips ImageKit transformation for a staged JPEG already sized to 720 × 720', async () => {
    stagedUpload.upsert.mockResolvedValue({ id: 'staged-square' });
    stagedUpload.updateMany.mockClear().mockResolvedValue({ count: 1 });
    const upload = jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const form = options?.body as FormData;
      expect(form.has('transformation')).toBe(false);
      return Response.json({ fileId: 'square', filePath: form.get('folder') + '/' + form.get('fileName'), fileType: 'image' });
    });
    try {
      await service.upload('owner', {
        folder: 'moments', fileName: 'square.jpg', contentType: 'image/jpeg', base64Data: '',
        squareMoment: true, momentDraftId: 'draft', momentPart: 'main',
      }, jpegHeader, 'en');
      expect(upload).toHaveBeenCalledTimes(1);
      expect(stagedUpload.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
        data: expect.objectContaining({ status: 'READY' }),
      }));
    } finally {
      upload.mockRestore();
    }
  });

  it('rejects an Expo manifest mislabeled as JPEG before uploading to ImageKit', async () => {
    stagedUpload.upsert.mockResolvedValue({ id: 'invalid-file' });
    stagedUpload.updateMany.mockClear().mockResolvedValue({ count: 1 });
    const upload = jest.spyOn(globalThis, 'fetch');
    try {
      await expect(service.upload('owner', {
        folder: 'moments', fileName: 'square.jpg', contentType: 'image/jpeg', base64Data: '',
        squareMoment: true, momentDraftId: 'draft', momentPart: 'main',
      }, Buffer.from('{"launchAsset": {}}'), 'en')).rejects.toBeInstanceOf(BadRequestException);
      expect(upload).not.toHaveBeenCalled();
    } finally {
      upload.mockRestore();
    }
  });

  it('does not publish an asset when square processing cannot be verified', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(async (_url, options) => {
        const form = options?.body as FormData;
        return Response.json({ fileId: 'new-asset', filePath: `${form.get('folder')}/${form.get('fileName')}` });
      })
      .mockResolvedValueOnce(new Response(null, { status: 400 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    try {
      await expect(service.upload('owner', {
        folder: 'moments', fileName: 'photo.jpg', contentType: 'image/jpeg', base64Data: '', squareMoment: true,
      }, Buffer.from('capture'), 'en')).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(fetchMock.mock.calls[2]?.[0]).toBe('https://api.imagekit.io/v1/files/new-asset');
      expect(fetchMock.mock.calls[2]?.[1]?.method).toBe('DELETE');
    } finally {
      fetchMock.mockRestore();
    }
  });

  it.each([
    { fileName: 'photo.jpg', contentType: 'image/jpeg', fileType: 'image', width: 720, height: 720, expected: 'READY' },
    { fileName: 'photo.jpg', contentType: 'image/jpeg', fileType: 'image', width: 720, height: 719, expected: 'PENDING' },
    { fileName: 'clip.mp4', contentType: 'video/mp4', fileType: 'video', width: 1280, height: 720, expected: 'READY' },
  ])('records $expected for a staged $fileName with dimensions $width × $height', async (fixture) => {
    stagedUpload.upsert.mockResolvedValue({ id: 'staged-file' });
    stagedUpload.updateMany.mockClear().mockResolvedValue({ count: 1 });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const form = options?.body as FormData;
      return Response.json({
        fileId: 'new-file', filePath: form.get('folder') + '/' + form.get('fileName'),
        fileType: fixture.fileType, width: fixture.width, height: fixture.height,
      });
    });
    try {
      await service.upload('owner', {
        folder: 'moments', fileName: fixture.fileName, contentType: fixture.contentType,
        base64Data: '', squareMoment: true, momentDraftId: 'draft', momentPart: 'main',
      }, fixture.fileType === 'image' ? jpegHeader : Buffer.from('capture'), 'en');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(stagedUpload.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
        data: expect.objectContaining({ status: fixture.expected }),
      }));
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('preserves both media references and the corner for a dual capture', () => {
    const media = '/main#pip=' + encodeURIComponent('/pip#corner=2');
    const mapped = mapMomentMedia(media, (url) => 'https://example.test' + url);
    expect(mapped).toBe('https://example.test/main#pip=' + encodeURIComponent('https://example.test/pip#corner=2'));
    expect(() => mapMomentMedia(media, (url) => {
      if (url === '/pip') throw new ForbiddenException();
      return url;
    })).toThrow(ForbiddenException);
  });

  it('applies thumb and grid ImageKit transforms and resolves batch media URLs', async () => {
    findFirst.mockResolvedValue({ id: 'membership' });
    const imgName = '44444444-4444-4444-8444-444444444444.jpg';
    const thumbUrl = new URL(await service.getDeliveryUrl('member', 'circle123', imgName, 'en', 'thumb'));
    expect(thumbUrl.pathname).toBe(`/example/tr:w-200,q-75/circle/attachments/circle123/${imgName}`);

    const gridUrl = new URL(await service.getDeliveryUrl('member', 'circle123', imgName, 'en', 'grid'));
    expect(gridUrl.pathname).toBe(`/example/tr:w-600,q-80/circle/attachments/circle123/${imgName}`);

    const momentPath = '/api/v1/storage/private-media/moments/owner/55555555-5555-4555-8555-555555555555.jpg';
    momentFindMany.mockResolvedValueOnce([{ photoUrl: momentPath }]);
    const resolved = await service.resolveMediaBatch(
      'member',
      [
        `/api/v1/storage/circle-attachments/circle123/${imgName}`,
        momentPath,
        'https://ik.imagekit.io/example/avatar.jpg',
      ],
      'en',
      { circleId: 'circle123', variant: 'thumb' },
    );

    expect(resolved[`/api/v1/storage/circle-attachments/circle123/${imgName}`]).toContain('/tr:w-200,q-75/');
    expect(resolved[momentPath]).toContain('/tr:w-200,q-75/');
    expect(resolved['https://ik.imagekit.io/example/avatar.jpg']).toBe(
      'https://ik.imagekit.io/example/avatar.jpg?tr=w-200,q-75',
    );

    const pipMomentPath = '/api/v1/storage/private-media/moments/owner/66666666-6666-4666-8666-666666666666.jpg';
    momentFindMany.mockResolvedValueOnce([{ photoUrl: `${pipMomentPath}#pip=abc` }]);
    const pipResolved = await service.resolveMediaBatch('member', [pipMomentPath], 'en', { variant: 'thumb' });
    expect(pipResolved[pipMomentPath]).toContain('/tr:w-200,q-75/');
  });
});
