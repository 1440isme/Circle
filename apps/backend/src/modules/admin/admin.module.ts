import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminSigningKeyGuard } from './admin-signing-key.guard';

@Module({
  imports: [ChatModule],
  controllers: [AdminController],
  providers: [AdminService, AdminSigningKeyGuard],
})
export class AdminModule {}
