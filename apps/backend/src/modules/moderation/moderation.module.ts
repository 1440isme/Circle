import { Module } from '@nestjs/common';
import { AdminSigningKeyGuard } from '../admin/admin-signing-key.guard';
import { ChatModule } from '../chat/chat.module';
import { AdminModerationController, ReportsController } from './moderation.controller';
import { ModerationService } from './moderation.service';

@Module({
  imports: [ChatModule],
  controllers: [ReportsController, AdminModerationController],
  providers: [ModerationService, AdminSigningKeyGuard],
  exports: [ModerationService],
})
export class ModerationModule {}
