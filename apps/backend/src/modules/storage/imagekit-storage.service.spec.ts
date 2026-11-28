import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseCircleAttachment } from '@circle/shared';
import { PrismaService } from '../../database/prisma.service';
import { ImageKitStorageService, mapMomentMedia } from './imagekit-storage.service';

describe(ImageKitStorageService.name, () => {
  const objectName = '22222222-2222-4222-8222-222222222222.gif';
  const endpoint = 'https://ik.imagekit.io/example';
  const findFirst = jest.fn();
  const prisma = { circleMember: { findFirst } } as unknown as PrismaService;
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
      where: { circleId: 'circle123', userId: 'member', circle: { deletedAt: null } },
      select: { id: true },
    });
    expect(url.origin).toBe('https://ik.imagekit.io');
    expect(url.pathname).toBe('/example/tr:orig-true/circle/attachments/circle123/' + objectName);
    expect(Number(url.searchParams.get('ik-t')) * 1000 - Date.now()).toBeLessThanOrEqual(300000);
    expect(url.searchParams.get('ik-s')).toMatch(/^[a-f0-9]{40}$/);
  });

  it('rejects malformed attachment paths before checking membership', async () => {
    expect(parseCircleAttachment('/api/v1/storage/circle-attachments/circle123/' + objectName + '?foo')).toBeNull();
    await expect(service.getDeliveryUrl('member', 'circle123', '../' + objectName, 'en'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).not.toHaveBeenCalled();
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
});
