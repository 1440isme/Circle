import { Module } from '@nestjs/common';
import { AdminSigningKeyGuard } from '../admin/admin-signing-key.guard';
import { AdminSupportController, SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  controllers: [SupportController, AdminSupportController],
  providers: [SupportService, AdminSigningKeyGuard],
})
export class SupportModule {}
