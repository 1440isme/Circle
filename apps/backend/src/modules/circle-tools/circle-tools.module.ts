import { Module, forwardRef } from '@nestjs/common';
import { CircleToolsService } from './circle-tools.service';
import { CircleToolsController } from './circle-tools.controller';
import { DatabaseModule } from '../../database/database.module';
import { ChatModule } from '../chat/chat.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CirclesModule } from '../circles/circles.module';
import { StorageModule } from '../storage/storage.module';
import { CircleToolsSupportService } from './services/circle-tools-support.service';
import { SharedAlbumService } from './services/shared-album.service';
import { DecisionWheelService } from './services/decision-wheel.service';
import { LiveWheelService } from './services/live-wheel.service';
import { AnonymousPostService } from './services/anonymous-post.service';
import { CalendarEventService } from './services/calendar-event.service';
import { PlanningSheetService } from './services/planning-sheet.service';
import { LiveLocationService } from './services/live-location.service';
import { PollService } from './services/poll.service';

const DOMAIN_SERVICES = [
  CircleToolsSupportService,
  SharedAlbumService,
  DecisionWheelService,
  LiveWheelService,
  AnonymousPostService,
  CalendarEventService,
  PlanningSheetService,
  LiveLocationService,
  PollService,
];

@Module({
  imports: [
    StorageModule,
    forwardRef(() => NotificationsModule),
    DatabaseModule,
    forwardRef(() => ChatModule),
    forwardRef(() => CirclesModule),
  ],
  controllers: [CircleToolsController],
  providers: [CircleToolsService, ...DOMAIN_SERVICES],
  exports: [CircleToolsService, ...DOMAIN_SERVICES],
})
export class CircleToolsModule {}
