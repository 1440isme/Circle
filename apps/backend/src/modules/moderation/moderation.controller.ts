import { Body, Controller, Get, Header, Param, Post, Query, UseGuards } from '@nestjs/common';
import { GlobalRole } from '@circle/types';
import { z } from 'zod';
import { AdminPortal } from '../../common/decorators/admin-portal.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AdminSigningKeyGuard } from '../admin/admin-signing-key.guard';
import { decisionSchema, ModerationService, reportSchema, supplementSchema } from './moderation.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ModerationService) {}

  @Get('preview')
  @Header('Cache-Control', 'no-store')
  async preview(@CurrentUser('id') actor: string, @Query() query: unknown) {
    return { data: await this.service.preview(actor, query) };
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@CurrentUser('id') actor: string, @Query() query: unknown) {
    return { data: await this.service.list(query, actor) };
  }

  @Post()
  async report(@CurrentUser('id') actor: string, @Body(new ZodValidationPipe(reportSchema)) input: z.infer<typeof reportSchema>) {
    return { data: await this.service.report(actor, input) };
  }
  @Post(':id/withdraw')
  async withdraw(@CurrentUser('id') actor: string, @Param('id') id: string) {
    return { data: await this.service.withdrawReport(id, actor) };
  }

  @Post(':id/supplements')
  async supplement(
    @CurrentUser('id') actor: string, @Param('id') id: string,
    @Body(new ZodValidationPipe(supplementSchema)) input: z.infer<typeof supplementSchema>,
  ) {
    return { data: await this.service.supplement(id, actor, input.note) };
  }

}

@Controller('admin/moderation')
@AdminPortal()
@Roles(GlobalRole.ADMIN)
@UseGuards(AdminSigningKeyGuard)
export class AdminModerationController {
  constructor(private readonly service: ModerationService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Query() query: unknown) { return this.service.list(query); }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  details(@Param('id') id: string, @CurrentUser('id') actor: string) {
    return this.service.details(id, actor);
  }

  @Post(':id/decisions')
  decide(
    @Param('id') id: string, @CurrentUser('id') actor: string,
    @Body(new ZodValidationPipe(decisionSchema)) input: z.infer<typeof decisionSchema>,
  ) { return this.service.decide(id, actor, input); }
}
