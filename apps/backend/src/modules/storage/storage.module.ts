import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { StorageController } from './storage.controller';
import { ImageKitStorageService } from './imagekit-storage.service';

@Module({
  controllers: [StorageController],
  providers: [StorageService, ImageKitStorageService],
  exports: [StorageService, ImageKitStorageService],
})
export class StorageModule {}
