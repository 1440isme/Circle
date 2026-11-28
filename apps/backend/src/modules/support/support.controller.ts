import { Body, Controller, Get, Header, Param, Post, Query, UseGuards } from '@nestjs/common';
import { GlobalRole } from '@circle/types';
import { z } from 'zod';
import { AdminPortal } from '../../common/decorators/admin-portal.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AdminSigningKeyGuard } from '../admin/admin-signing-key.guard';
import { createSupportSchema, supportActionSchema, staffReplySchema, supportReplySchema, SupportService } from './support.service';

@Controller('support')
export class SupportController {
  constructor(private readonly service: SupportService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@CurrentUser('id') actor: string, @Query() query: unknown) {
    return { data: await this.service.list(query, actor) };
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async details(@CurrentUser('id') actor: string, @Param('id') id: string, @Query() query: unknown) {
    return { data: await this.service.details(id, actor, query) };
  }

  @Post()
  async create(@CurrentUser('id') actor: string, @Body(new ZodValidationPipe(createSupportSchema)) input: z.infer<typeof createSupportSchema>) {
    return { data: await this.service.create(actor, input) };
  }

  @Post(':id/replies')
  async reply(
    @CurrentUser('id') actor: string, @Param('id') id: string,
    @Body(new ZodValidationPipe(supportReplySchema)) input: z.infer<typeof supportReplySchema>,
  ) {
    return { data: await this.service.reply(id, actor, input.body, false) };
  }
}

@Controller('admin/support')
@AdminPortal()
@Roles(GlobalRole.ADMIN)
@UseGuards(AdminSigningKeyGuard)
export class AdminSupportController {
  constructor(private readonly service: SupportService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Query() query: unknown) {
    return this.service.list(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  details(@Param('id') id: string, @Query() query: unknown) {
    return this.service.details(id, undefined, query);
  }

  @Post(':id/actions')
  changeCase(
    @CurrentUser('id') actor: string, @Param('id') id: string,
    @Body(new ZodValidationPipe(supportActionSchema)) input: z.infer<typeof supportActionSchema>,
  ) {
    return this.service.changeCase(id, actor, input);
  }

  @Post(':id/replies')
  reply(
    @CurrentUser('id') actor: string, @Param('id') id: string,
    @Body(new ZodValidationPipe(staffReplySchema)) input: z.infer<typeof staffReplySchema>,
  ) {
    return this.service.reply(id, actor, input.body, true, input.resolve);
  }
}
