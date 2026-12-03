import { Module, forwardRef } from '@nestjs/common';
import { MomentsService } from './moments.service';
import { MomentProcessingWorker } from './moment-processing.worker';
import { MomentsController } from './moments.controller';
import { DatabaseModule } from '../../database/database.module';
import { ChatModule } from '../chat/chat.module';
import { NotificationsModule } from '../notifications/notifications.module';

import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [StorageModule, forwardRef(() => NotificationsModule), DatabaseModule, ChatModule],
  controllers: [MomentsController],
  providers: [MomentsService, MomentProcessingWorker],
  exports: [MomentsService],
})
export class MomentsModule {}
