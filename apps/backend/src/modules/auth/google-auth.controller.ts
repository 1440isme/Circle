import { Body, Controller, Get, Header, Headers, HttpCode, Ip, Post, Query, Redirect } from '@nestjs/common';
import { resolveLocale } from '@circle/shared';
import { GoogleLoginPlatform } from '@circle/types';
import { z } from 'zod';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { GoogleAuthService } from './google-auth.service';

@Controller('auth/google')
export class GoogleAuthController {
  constructor(private readonly google: GoogleAuthService) {}

  @Public()
  @Get('status')
  @Header('Cache-Control', 'no-store')
  status(@Query('platform') platform?: string) {
    return { success: true, data: { enabled: this.google.isEnabled(platform === 'mobile' ? 'mobile' : 'web') } };
  }

  @Public()
  @Post('start')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async start(
    @Body(new ZodValidationPipe(z.object({ platform: z.enum(['web', 'mobile']) }))) dto: { platform: GoogleLoginPlatform },
    @Ip() ip: string,
    @Headers('x-circle-locale') locale?: string,
  ) {
    return { success: true, data: await this.google.start(dto.platform, ip, resolveLocale(locale)) };
  }

  @Public()
  @Get('callback')
  @Redirect()
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  async callback(@Query('state') state: unknown, @Query('code') code: unknown) {
    return { url: await this.google.callback(state, code) };
  }

  @Public()
  @Post('finish')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async finish(
    @Body(new ZodValidationPipe(z.object({
      proof: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      password: z.string().min(1).optional(),
    }))) dto: { proof: string; password?: string },
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
    @Headers('x-circle-locale') locale?: string,
  ) {
    const data = await this.google.finish(dto.proof, dto.password, userAgent, ip, resolveLocale(locale));
    return { success: true, data };
  }
}
