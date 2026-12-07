import { Module, forwardRef } from '@nestjs/common';
import { CircleToolsService } from './circle-tools.service';
import { CircleToolsController } from './circle-tools.controller';
import { DatabaseModule } from '../../database/database.module';
import { ChatModule } from '../chat/chat.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CirclesModule } from '../circles/circles.module';

import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    StorageModule,
    forwardRef(() => NotificationsModule),
    DatabaseModule,
    forwardRef(() => ChatModule),
    forwardRef(() => CirclesModule),
  ],
  controllers: [CircleToolsController],
  providers: [CircleToolsService],
  exports: [CircleToolsService],
})
export class CircleToolsModule {}
