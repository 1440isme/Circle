import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { StorageController } from './storage.controller';
import { ImageKitStorageService } from './imagekit-storage.service';
import { CloudinaryVideoService } from './cloudinary-video.service';

@Module({
  controllers: [StorageController],
  providers: [StorageService, ImageKitStorageService, CloudinaryVideoService],
  exports: [StorageService, ImageKitStorageService, CloudinaryVideoService],
})
export class StorageModule {}
