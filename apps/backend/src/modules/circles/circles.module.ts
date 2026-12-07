import { forwardRef, Module } from '@nestjs/common';
import { CirclesController } from './circles.controller';
import { CirclesService } from './circles.service';
import { ModerationModule } from '../moderation/moderation.module';
import { ChatModule } from '../chat/chat.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CircleToolsModule } from '../circle-tools/circle-tools.module';

@Module({
  imports: [
    ModerationModule,
    forwardRef(() => NotificationsModule),
    forwardRef(() => ChatModule),
    forwardRef(() => CircleToolsModule),
  ],
  controllers: [CirclesController],
  providers: [CirclesService],
  exports: [CirclesService],
})
export class CirclesModule {}
