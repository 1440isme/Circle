import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Delete, Query, UseGuards } from '@nestjs/common';
import { GlobalRole } from '@circle/types';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AdminPortal } from '../../common/decorators/admin-portal.decorator';
import { RedisService } from '../../database/redis.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { campaignSchema, campaignStatusSchema, circleStatusSchema, AdminService } from './admin.service';
import { accountStatusSchema } from './admin-account-status';
import { AdminSigningKeyGuard } from './admin-signing-key.guard';

@Controller('admin')
@AdminPortal()
@Roles(GlobalRole.ADMIN)
@UseGuards(AdminSigningKeyGuard)
export class AdminController {
  constructor(private readonly admin: AdminService, private readonly redis: RedisService) {}

  @Get('session')
  @Header('Cache-Control', 'no-store')
  session(@CurrentUser('email') email: string, @CurrentUser('id') id: string) {
    return { email, id };
  }

  @Delete('session')
  @HttpCode(204)
  async logout(@CurrentUser('adminSessionId') sessionId: string) {
    await this.redis.getClient().del(`admin:session:${sessionId}`);
  }

  @Get('metrics')
  @Header('Cache-Control', 'no-store')
  metrics() {
    return this.admin.metrics();
  }

  @Get('growth')
  @Header('Cache-Control', 'no-store')
  growth(@Query() query: unknown) {
    return this.admin.growth(query);
  }

  @Get('growth/campaigns')
  @Header('Cache-Control', 'no-store')
  campaigns() { return this.admin.campaigns(); }

  @Post('growth/campaigns')
  createCampaign(@Body(new ZodValidationPipe(campaignSchema)) input: z.infer<typeof campaignSchema>) {
    return this.admin.createCampaign(input.label);
  }

  @Patch('growth/campaigns/:id')
  changeCampaignStatus(@Param('id') id: string, @Body(new ZodValidationPipe(campaignStatusSchema)) input: z.infer<typeof campaignStatusSchema>) {
    return this.admin.changeCampaignStatus(id, input.isActive);
  }

  @Get('users')
  @Header('Cache-Control', 'no-store')
  users(@Query() query: unknown) {
    return this.admin.users(query);
  }

  @Get('users/:id')
  @Header('Cache-Control', 'no-store')
  userDetails(@Param('id') id: string) {
    return this.admin.userDetails(id);
  }

  @Patch('users/:id/status')
  @Header('Cache-Control', 'no-store')
  changeAccountStatus(
    @CurrentUser('id') actorId: string,
    @Param('id') targetId: string,
    @Body(new ZodValidationPipe(accountStatusSchema)) input: z.infer<typeof accountStatusSchema>,
  ) {
    return this.admin.changeAccountStatus(actorId, targetId, input);
  }

  @Get('circles/:id')
  circleDetails(@Param('id') id: string) { return this.admin.circleDetails(id); }

  @Patch('circles/:id/status')
  changeCircleStatus(@CurrentUser('id') actorId: string, @Param('id') id: string, @Body(new ZodValidationPipe(circleStatusSchema)) input: z.infer<typeof circleStatusSchema>) { return this.admin.changeCircleStatus(id, actorId, input); }

  @Get('circles')
  @Header('Cache-Control', 'no-store')
  circles(@Query() query: unknown) {
    return this.admin.circles(query);
  }
}
