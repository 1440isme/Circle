import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CloudinaryVideoService } from './cloudinary-video.service';

describe(CloudinaryVideoService.name, () => {
  it('is disabled when Cloudinary env vars are missing', () => {
    const config = new ConfigService();
    const service = new CloudinaryVideoService(config);
    expect(service.enabled).toBe(false);
  });

  it('throws ServiceUnavailableException if uploadVideo is called when disabled', async () => {
    const config = new ConfigService();
    const service = new CloudinaryVideoService(config);
    await expect(
      service.uploadVideo(
        'circle1',
        { folder: 'attachments', circleId: 'circle1', fileName: 'clip.mp4', contentType: 'video/mp4', base64Data: '' },
        Buffer.from('mp4'),
        'clip.mp4',
        'video/mp4',
        'en',
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('signs and uploads video to Cloudinary video/upload endpoint', async () => {
    const config = new ConfigService();
    jest.spyOn(config, 'get').mockImplementation((key: string) => {
      if (key === 'CLOUDINARY_CLOUD_NAME') return 'demo-cloud';
      if (key === 'CLOUDINARY_API_KEY') return 'key-123';
      if (key === 'CLOUDINARY_API_SECRET') return 'secret-456';
      return '';
    });
    const service = new CloudinaryVideoService(config);
    expect(service.enabled).toBe(true);

    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      Response.json({
        secure_url: 'https://res.cloudinary.com/demo-cloud/video/upload/v1/circle/attachments/circle1/uuid.mp4',
        public_id: 'circle/attachments/circle1/uuid',
        bytes: 4096,
      }),
    );

    try {
      const result = await service.uploadVideo(
        'circle1',
        { folder: 'attachments', circleId: 'circle1', fileName: 'clip.mp4', contentType: 'video/mp4', base64Data: '' },
        Buffer.from('mp4-bytes'),
        'clip.mp4',
        'video/mp4',
        'en',
      );
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.cloudinary.com/v1_1/demo-cloud/video/upload',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(result.publicUrl).toBe('https://res.cloudinary.com/demo-cloud/video/upload/v1/circle/attachments/circle1/uuid.mp4');
      expect(result.fileSize).toBe(4096);
    } finally {
      fetchMock.mockRestore();
    }
  });
});
