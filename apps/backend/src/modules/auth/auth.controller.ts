import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Header,
  HttpCode,
  HttpStatus,
  Ip,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'crypto';
import { isIP } from 'net';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import {
  AttestationService,
  type MobileAttestationInput,
} from './attestation/attestation.service';
import { PrismaService } from '../../database/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ApiResponse, AuthResponseData, AuthUserData, GlobalRole, PublicUserEntity, SessionEntity } from '@circle/types';
import { createAuthSchemas, resolveLocale } from '@circle/shared';

function attestationFromHeaders(
  platform: string | undefined,
  token: string | undefined,
  nonce: string | undefined,
  keyId: string | undefined,
  kind: string | undefined,
): MobileAttestationInput | undefined {
  if (!token || !nonce) return undefined;
  return { platform, token, nonce, keyId, kind };
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly configService?: ConfigService,
    @Optional() private readonly attestationService?: AttestationService,
  ) {}

  /**
   * Issue #251: issues the single-use challenge a mobile attestation
   * proof must bind to. Public by necessity (it precedes login), and
   * covered by the global rate-limit guard.
   */
  @Public()
  @Post('attestation/challenge')
  @HttpCode(HttpStatus.OK)
  async attestationChallenge(): Promise<ApiResponse<{ nonce: string }>> {
    const data = await this.attestationService!.issueChallenge();
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Challenge issued',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).registerDtoSchema)) dto: RegisterDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
    @Headers('x-client-platform') clientPlatform?: string,
    @Headers('x-attestation-token') attestationToken?: string,
    @Headers('x-attestation-nonce') attestationNonce?: string,
    @Headers('x-attestation-key-id') attestationKeyId?: string,
    @Headers('x-attestation-kind') attestationKind?: string,
    @Ip() ipAddress?: string,
  ): Promise<ApiResponse<AuthResponseData>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.register(
      dto,
      userAgent,
      ipAddress,
      locale,
      clientPlatform,
      attestationFromHeaders(clientPlatform, attestationToken, attestationNonce, attestationKeyId, attestationKind),
    );
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      message: 'Registration successful',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).loginSchema)) dto: LoginDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
    @Headers('x-client-platform') clientPlatform?: string,
    @Headers('x-attestation-token') attestationToken?: string,
    @Headers('x-attestation-nonce') attestationNonce?: string,
    @Headers('x-attestation-key-id') attestationKeyId?: string,
    @Headers('x-attestation-kind') attestationKind?: string,
    @Ip() ipAddress?: string,
  ): Promise<ApiResponse<AuthResponseData>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.login(
      dto,
      userAgent,
      ipAddress,
      locale,
      undefined,
      clientPlatform,
      attestationFromHeaders(clientPlatform, attestationToken, attestationNonce, attestationKeyId, attestationKind),
    );
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Login successful',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('web-login')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  async webLogin(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).loginSchema)) dto: LoginDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('x-circle-client-ip') proxiedClientIp?: string,
    @Headers('x-circle-proxy-secret') proxySecret?: string,
    @Ip() ipAddress?: string,
  ) {
    // The session IP defaults to req.ip (@Ip): with `trust proxy` set it is
    // the address observed at the trusted proxy hop and cannot be forged by
    // the client. The web tier may assert the real client IP instead, but
    // only by proving it holds the shared WEB_LOGIN_PROXY_SECRET — the
    // X-Forwarded-For chain itself is never parsed here, because its head
    // is client-controlled (proxies append, they do not strip).
    const sessionIp = this.resolveProxiedClientIp(proxiedClientIp, proxySecret) ?? ipAddress;
    const data = await this.authService.login(
      dto,
      userAgent,
      sessionIp,
      resolveLocale(circleLocale),
      'web',
    );
    return { data };
  }

  /**
   * Returns the client IP asserted by the web tier when — and only when —
   * the caller proves it holds the shared WEB_LOGIN_PROXY_SECRET and the
   * asserted value is a syntactically valid IP. Any doubt returns
   * undefined and the caller falls back to the unspoofable req.ip.
   */
  private resolveProxiedClientIp(clientIp?: string, proxySecret?: string): string | undefined {
    const expected = this.configService?.get<string>('WEB_LOGIN_PROXY_SECRET')?.trim();
    if (!expected || !proxySecret || !clientIp) return undefined;
    // Compare digests so the check is constant-time regardless of the
    // provided secret's length.
    const providedDigest = createHash('sha256').update(proxySecret).digest();
    const expectedDigest = createHash('sha256').update(expected).digest();
    if (!timingSafeEqual(providedDigest, expectedDigest)) return undefined;
    const candidate = clientIp
      .split(',')
      .map((part) => part.trim())
      .find((part) => part.length > 0);
    return candidate && isIP(candidate) ? candidate : undefined;
  }

  @Public()
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).verifyOtpSchema)) dto: VerifyOtpDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
    @Ip() ipAddress?: string,
  ): Promise<ApiResponse<AuthResponseData>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.verifyOtp(dto, userAgent, ipAddress, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Email verification successful',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  async resendOtp(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).resendOtpSchema)) dto: ResendOtpDto,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.resendOtp(dto, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).forgotPasswordSchema)) dto: ForgotPasswordDto,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
    @Headers('x-client-platform') clientPlatform?: string,
    @Headers('x-attestation-token') attestationToken?: string,
    @Headers('x-attestation-nonce') attestationNonce?: string,
    @Headers('x-attestation-key-id') attestationKeyId?: string,
    @Headers('x-attestation-kind') attestationKind?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.forgotPassword(
      dto,
      locale,
      clientPlatform,
      attestationFromHeaders(clientPlatform, attestationToken, attestationNonce, attestationKeyId, attestationKind),
    );
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).resetPasswordDtoSchema)) dto: ResetPasswordDto,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.resetPassword(dto, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).refreshTokenSchema)) dto: RefreshTokenDto,
    @Headers('user-agent') userAgent?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
    @Ip() ipAddress?: string,
  ): Promise<ApiResponse<AuthResponseData>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.refreshTokens(dto, userAgent, ipAddress, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Token refresh successful',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser('id') userId: string,
    @Body() body?: { refreshToken?: string },
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.logout(userId, body?.refreshToken, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @HttpCode(HttpStatus.OK)
  async getCurrentUser(
    @CurrentUser() user: AuthUserData,
  ): Promise<ApiResponse<AuthUserData>> {
    let data = user;
    if (this.prisma?.user?.findUnique) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: user.id },
        include: { profile: true },
      });
      if (!dbUser || !dbUser.isActivated || dbUser.deletedAt || dbUser.suspendedAt) {
        throw new UnauthorizedException('User account is inactive or not found');
      }
      data = {
        id: dbUser.id,
        email: dbUser.email,
        globalRole: dbUser.globalRole as GlobalRole,
        hasPassword: Boolean(dbUser.passwordHash),
        profile: dbUser.profile
          ? {
              ...dbUser.profile,
              dateOfBirth: dbUser.profile.dateOfBirth?.toISOString() || null,
              updatedAt: dbUser.profile.updatedAt.toISOString(),
            }
          : null,
      };
    }

    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).updateProfileSchema)) dto: UpdateProfileDto,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<AuthUserData>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.updateProfile(userId, dto, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'Profile updated successfully',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).changePasswordDtoSchema)) dto: ChangePasswordDto,
    @Headers('x-refresh-token') currentRefreshToken?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.changePassword(userId, dto, currentRefreshToken, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('password/otp')
  @HttpCode(HttpStatus.OK)
  async requestPasswordOtp(
    @CurrentUser('id') userId: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.requestPasswordOtp(userId, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('set-password')
  @HttpCode(HttpStatus.OK)
  async setPassword(
    @CurrentUser('id') userId: string,
    @Body(new ZodValidationPipe((locale) => createAuthSchemas(locale).setPasswordDtoSchema)) dto: SetPasswordDto,
    @Headers('x-refresh-token') currentRefreshToken?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.setPassword(userId, dto, currentRefreshToken, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('users/search')
  @HttpCode(HttpStatus.OK)
  async searchUsers(
    @CurrentUser('id') currentUserId: string,
    @Query('q') query?: string,
  ): Promise<ApiResponse<PublicUserEntity[]>> {
    const data = await this.authService.searchPublicUsers(query, currentUserId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  @HttpCode(HttpStatus.OK)
  async getSessions(
    @CurrentUser('id') userId: string,
    @Headers('x-refresh-token') currentRefreshToken?: string,
  ): Promise<ApiResponse<SessionEntity[]>> {
    const data = await this.authService.getUserSessions(userId, currentRefreshToken);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions/other')
  @HttpCode(HttpStatus.OK)
  async revokeOtherSessions(
    @CurrentUser('id') userId: string,
    @Headers('x-refresh-token') currentRefreshToken?: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.revokeOtherSessions(userId, currentRefreshToken, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.OK)
  async revokeSession(
    @CurrentUser('id') userId: string,
    @Param('sessionId') sessionId: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ message: string }>> {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    const data = await this.authService.revokeSession(userId, sessionId, locale);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: data.message,
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
