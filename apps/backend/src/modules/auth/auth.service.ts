import type { JwtSignOptions } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { requireJwtSecret } from '../../common/config/security.config';
import { JwtService } from '@nestjs/jwt';
import type { User, UserProfile } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { MailService } from '../mail/mail.service';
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
import { AuthResponseData, AuthTokens, AuthUserData, GlobalRole, PublicUserEntity, SessionEntity } from '@circle/types';
import { Locale, locales } from '@circle/shared';
import { TurnstileService } from './turnstile.service';
import {
  AttestationService,
  type MobileAttestationInput,
} from './attestation/attestation.service';
import { markCredentialsChanged, markSessionRevoked } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  private readonly bcryptSaltRounds = 12;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly turnstileService: TurnstileService,
    private readonly attestationService: AttestationService,
  ) {}

  /**
   * Bot protection for the public auth endpoints (issue #251, PR #260
   * review fix). Web requests must pass Turnstile. A mobile request is
   * exempt ONLY when it carries a server-verified app attestation
   * (Play Integrity / App Attest) bound to a single-use challenge — the
   * self-declared `x-client-platform` header on its own proves nothing
   * and never skips the check.
   */
  private async assertBotProtection(params: {
    turnstileToken?: string;
    ipAddress?: string;
    clientPlatform?: string;
    attestation?: MobileAttestationInput;
    t: (typeof locales)['vi'];
  }): Promise<void> {
    if (!this.turnstileService.isEnabled()) {
      return;
    }
    if (params.clientPlatform === 'mobile' && params.attestation) {
      const verified = await this.attestationService.verifyMobileAttestation(params.attestation);
      if (verified) {
        return;
      }
    }
    const isHuman = await this.turnstileService.validateToken(params.turnstileToken, params.ipAddress);
    if (!isHuman) {
      throw new BadRequestException(params.t.auth.turnstileFailed);
    }
  }

  /**
   * Hashes a password using Bcrypt with cost 12.
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.bcryptSaltRounds);
  }

  /**
   * Compares plain password with Bcrypt hash.
   */
  async comparePassword(plain: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plain, hashed);
  }

  /**
   * Hashes a refresh token string using SHA-256 for secure database storage and lookup.
   */
  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Generates a cryptographically random 6-digit numeric OTP string.
   */
  generateNumericOtp(): string {
    return crypto.randomInt(100000, 1000000).toString();
  }

  /**
   * Generates a unique default user handle identifier (e.g. user_e7b1a2).
   */
  async generateDefaultHandle(displayName: string): Promise<string> {
    const baseSlug = __stripEdgeChars(displayName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_'), '_', true)
      .slice(0, 15);

    const prefix = baseSlug.length >= 2 ? baseSlug : 'user';

    for (let attempts = 0; attempts < 10; attempts++) {
      const suffix = crypto.randomBytes(3).toString('hex');
      const candidate = `${prefix}_${suffix}`;
      const existing = await this.prisma.userProfile.findUnique({
        where: { handle: candidate },
      });
      if (!existing) {
        return candidate;
      }
    }
    return `user_${Date.now().toString(36)}`;
  }

  /**
   * Issues Dual-Token pair (Access Token 15m + Refresh Token 7d).
   */
  async generateTokens(payload: { sub: string; email: string; globalRole: string; sessionRevision?: number }): Promise<AuthTokens> {
    const accessSecret = requireJwtSecret(this.configService, 'JWT_ACCESS_SECRET');
    const refreshSecret = requireJwtSecret(this.configService, 'JWT_REFRESH_SECRET');
    const accessExpiresIn = this.configService.get<JwtSignOptions['expiresIn']>('JWT_ACCESS_EXPIRES_IN') || '15m';
    const refreshExpiresIn = this.configService.get<JwtSignOptions['expiresIn']>('JWT_REFRESH_EXPIRES_IN') || '7d';

    const sessionId = crypto.randomUUID();
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync({ ...payload, issuedAtMs: Date.now() }, {
        secret: accessSecret,
        expiresIn: accessExpiresIn,
        jwtid: sessionId,
      }),
      this.jwtService.signAsync(payload, {
        secret: refreshSecret,
        expiresIn: refreshExpiresIn,
        jwtid: sessionId,
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: 900, // 15 minutes in seconds
    };
  }

  /**
   * Persists a hashed refresh token session into database.
   */
  async storeRefreshToken(
    userId: string,
    refreshToken: string,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const decoded = this.jwtService.decode?.(refreshToken) as { jti?: string } | null;
    const sessionId = typeof decoded?.jti === 'string' && decoded.jti ? decoded.jti : undefined;

    await this.prisma.refreshToken.create({
      data: {
        ...(sessionId ? { id: sessionId } : {}),
        userId,
        tokenHash,
        expiresAt,
        userAgent,
        // Normalize IPv4-mapped IPv6 addresses (::ffff:203.0.113.7) so session
        // lists show the plain client IP.
        ipAddress: ipAddress?.startsWith('::ffff:')
          ? ipAddress.slice('::ffff:'.length)
          : ipAddress,
      },
    });
  }

  /**
   * US-AUTH-001 & US-AUTH-004: Register user with isActivated: false and send verification OTP.
   */
  async register(
    dto: RegisterDto,
    _userAgent?: string,
    ipAddress?: string,
    locale: Locale = 'vi',
    clientPlatform?: string,
    attestation?: MobileAttestationInput,
  ): Promise<AuthResponseData> {
    const t = locales[locale] || locales.vi;
    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableException(t.auth.emailDeliveryUnavailable);
    }

    await this.assertBotProtection({
      turnstileToken: dto.turnstileToken,
      ipAddress,
      clientPlatform,
      attestation,
      t,
    });

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException(t.auth.emailAlreadyRegistered);
    }

    const passwordHash = await this.hashPassword(dto.password);
    const defaultHandle = await this.generateDefaultHandle(dto.displayName);

    const user = await this.prisma.$transaction(async (tx) => {
      const campaign = dto.campaignCode ? await tx.growthCampaign.findFirst({
        where: { code: dto.campaignCode, isActive: true }, select: { id: true },
      }) : null;
      const newUser = await tx.user.create({
        data: {
          email: dto.email.toLowerCase(),
          passwordHash,
          isActivated: false,
          globalRole: GlobalRole.USER,
          ...(campaign && { growthCampaignId: campaign.id }),
          profile: {
            create: {
              handle: defaultHandle,
              displayName: dto.displayName.trim(),
            },
          },
        },
        include: { profile: true },
      });

      return newUser;
    });

    // Generate & store OTP in Redis (TTL 300 seconds = 5 minutes)
    const otp = this.generateNumericOtp();
    await this.redis.set(`otp:verify:${user.email}`, otp, 300);

    const delivered = await this.mailService.sendOtpVerification(user.email, otp, user.profile?.displayName, locale);
    if (!delivered) throw new ServiceUnavailableException(t.auth.emailDeliveryUnavailable);

    return {
      user: {
        id: user.id,
        email: user.email,
        globalRole: user.globalRole as GlobalRole,
        hasPassword: Boolean((user as User).passwordHash),
        profile: user.profile
          ? {
              ...user.profile,
              dateOfBirth: user.profile.dateOfBirth?.toISOString() || null,
              updatedAt: user.profile.updatedAt.toISOString(),
            }
          : null,
      },
      tokens: null as any,
    };
  }

  /**
   * US-AUTH-002: Login with email & password, issuance of Dual-token JWT.
   */
  login(dto: LoginDto, userAgent?: string, ipAddress?: string, locale?: Locale, mode?: undefined, clientPlatform?: string, attestation?: MobileAttestationInput): Promise<AuthResponseData>;
  login(dto: LoginDto, userAgent: string | undefined, ipAddress: string | undefined, locale: Locale, mode: 'web'):
    Promise<AuthResponseData | { admin: true; accessToken: string; expiresIn: number }>;
  async login(
    dto: LoginDto,
    userAgent?: string,
    ipAddress?: string,
    locale: Locale = 'vi',
    mode?: 'web',
    clientPlatform?: string,
    attestation?: MobileAttestationInput,
  ): Promise<AuthResponseData | { admin: true; accessToken: string; expiresIn: number }> {
    const t = locales[locale] || locales.vi;

    if (mode === 'web') {
      const client = this.redis.getClient();
      const bucket = Math.floor(Date.now() / 600000);
      const account = this.hashToken(dto.email.toLowerCase());
      const key = `web:login:${account}:${bucket}`;
      const attempts = await client.incr(key);
      await client.expire(key, 600);
      if (attempts > 12) throw new HttpException(t.admin.limited, HttpStatus.TOO_MANY_REQUESTS);
    }

    await this.assertBotProtection({
      turnstileToken: dto.turnstileToken,
      ipAddress,
      clientPlatform,
      attestation,
      t,
    });

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: { profile: true },
    });

    if (!user || user.deletedAt || !user.passwordHash) {
      throw new UnauthorizedException(t.auth.invalidCredentials);
    }

    if (user.globalRole === GlobalRole.ADMIN && mode !== 'web') {
      throw new UnauthorizedException(t.auth.invalidCredentials);
    }

    const isPasswordValid = await this.comparePassword(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException(t.auth.invalidCredentials);
    }
    if (user.suspendedAt) {
      if (dto.appeal) {
        const id = `appeal-${this.hashToken(`${user.id}:${user.suspendedAt.getTime()}`).slice(0, 40)}`;
        try {
          await this.prisma.supportCase.upsert({
            where: { id },
            update: {},
            create: {
              id, userId: user.id, kind: 'HELP', subject: t.auth.appealTitle,
              messages: { create: { actorId: user.id, staff: false, body: dto.appeal } },
            },
          });
        } catch (error) {
          // A concurrent retry may have created the same request.
          if (!(await this.prisma.supportCase.findUnique({ where: { id }, select: { id: true } }))) throw error;
        }
        throw new UnauthorizedException({ message: t.auth.appealReceived, code: 'ACCOUNT_APPEAL_RECEIVED' });
      }
      throw new UnauthorizedException({ message: t.auth.accountSuspended, code: 'ACCOUNT_SUSPENDED' });
    }

    if (user.globalRole === GlobalRole.ADMIN) {
      if (!user.isActivated) throw new UnauthorizedException(t.auth.invalidCredentials);
      const secret = this.configService.get<string>('JWT_ACCESS_SECRET');
      if (!secret || secret.trim().length < 32) throw new ServiceUnavailableException();
      const expiresIn = 900;
      const sessionId = crypto.randomUUID();
      const accessToken = await this.jwtService.signAsync({
        sub: user.id,
        email: user.email,
        globalRole: user.globalRole,
        sessionRevision: user.sessionsValidAfter?.getTime(),
        adminPortal: true,
      }, { secret, expiresIn, jwtid: sessionId });
      await this.redis.getClient().set(`admin:session:${sessionId}`, user.id, 'EX', expiresIn);
      // Per-user index so role/status changes can revoke every live
      // portal session of an admin explicitly (see AdminService).
      await this.redis.getClient().sadd(`admin:sessions:${user.id}`, sessionId);
      await this.redis.getClient().expire(`admin:sessions:${user.id}`, expiresIn);
      return { admin: true as const, accessToken, expiresIn };
    }

    if (!user.isActivated) {
      throw new UnauthorizedException({
        message: t.auth.accountNotActivated,
        code: 'ACCOUNT_NOT_ACTIVATED',
        email: user.email,
      });
    }

    return this.issueUserSession(user, userAgent, ipAddress);
  }

  async issueUserSession(
    user: User & { profile: UserProfile | null },
    userAgent?: string,
    ipAddress?: string,
  ): Promise<AuthResponseData> {
    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      globalRole: user.globalRole,
      sessionRevision: user.sessionsValidAfter?.getTime(),
    });

    await this.storeRefreshToken(user.id, tokens.refreshToken, userAgent, ipAddress);

    return {
      user: {
        id: user.id,
        email: user.email,
        globalRole: user.globalRole as GlobalRole,
        hasPassword: Boolean((user as User).passwordHash),
        profile: user.profile
          ? {
              ...user.profile,
              dateOfBirth: user.profile.dateOfBirth?.toISOString() || null,
              updatedAt: user.profile.updatedAt.toISOString(),
            }
          : null,
      },
      tokens,
    };
  }

  /**
   * US-AUTH-004: Verifies 6-digit OTP to activate account and issue tokens.
   */
  async verifyOtp(
    dto: VerifyOtpDto,
    userAgent?: string,
    ipAddress?: string,
    locale: Locale = 'vi',
  ): Promise<AuthResponseData> {
    const t = locales[locale] || locales.vi;
    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (!user || user.deletedAt || user.suspendedAt || user.globalRole === GlobalRole.ADMIN) {
      throw new BadRequestException(t.auth.userNotFound);
    }

    if (user.isActivated) {
      throw new BadRequestException(t.auth.otpExpiredOrNotFound);
    }

    const otpKey = `otp:verify:${email}`;
    const attemptKey = `otp:attempts:verify:${email}`;

    const storedOtp = await this.redis.get(otpKey);
    if (!storedOtp) {
      throw new BadRequestException(t.auth.otpExpiredOrNotFound);
    }

    const attempts = Number(await this.redis.get(attemptKey)) || 0;
    if (attempts >= 5) {
      await this.redis.del(otpKey);
      await this.redis.del(attemptKey);
      throw new BadRequestException(t.auth.otpMaxAttemptsExceeded);
    }

    if (storedOtp !== dto.otp) {
      await this.redis.incr(attemptKey);
      await this.redis.expire(attemptKey, 300);
      throw new BadRequestException(t.auth.otpIncorrect);
    }

    // Clean up Redis keys and invalidate prior access tokens
    await this.redis.del(otpKey);
    await this.redis.del(attemptKey);
    await markCredentialsChanged(this.redis, user.id);

    // Activate user in DB
    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: { isActivated: true },
      include: { profile: true },
    });

    // Generate tokens
    const tokens = await this.generateTokens({
      sub: updatedUser.id,
      email: updatedUser.email,
      globalRole: updatedUser.globalRole,
      sessionRevision: updatedUser.sessionsValidAfter?.getTime(),
    });

    await this.storeRefreshToken(updatedUser.id, tokens.refreshToken, userAgent, ipAddress);

    return {
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        globalRole: updatedUser.globalRole as GlobalRole,
        profile: updatedUser.profile
          ? {
              ...updatedUser.profile,
              dateOfBirth: updatedUser.profile.dateOfBirth?.toISOString() || null,
              updatedAt: updatedUser.profile.updatedAt.toISOString(),
            }
          : null,
      },
      tokens,
    };
  }

  /**
   * US-AUTH-004: Resends OTP with 60-second cooldown rate limit.
   */
  async resendOtp(
    dto: ResendOtpDto,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;
    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableException(t.auth.emailDeliveryUnavailable);
    }
    const email = dto.email.toLowerCase();
    const type = dto.type || 'VERIFICATION';
    const cooldownKey = `otp:cooldown:${type}:${email}`;

    const isInCooldown = await this.redis.get(cooldownKey);
    if (isInCooldown) {
      throw new BadRequestException(t.auth.resendCooldown);
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (!user) {
      // Anti-enumeration protection
      return { message: t.auth.resendGenericNotice };
    }

    if (type === 'VERIFICATION' && user.isActivated) {
      throw new BadRequestException(t.auth.accountAlreadyActivated);
    }

    const otp = this.generateNumericOtp();
    const otpKey = type === 'VERIFICATION' ? `otp:verify:${email}` : `otp:forgot:${email}`;
    const attemptKey =
      type === 'VERIFICATION' ? `otp:attempts:verify:${email}` : `otp:attempts:forgot:${email}`;

    await this.redis.set(otpKey, otp, 300); // 5 mins
    await this.redis.del(attemptKey); // Reset attempts
    await this.redis.set(cooldownKey, '1', 60); // 60s cooldown

    const delivered = type === 'VERIFICATION'
      ? await this.mailService.sendOtpVerification(email, otp, user.profile?.displayName, locale)
      : await this.mailService.sendPasswordResetOtp(email, otp, user.profile?.displayName, locale);

    return { message: delivered ? t.auth.resendSuccessNotice : t.auth.resendGenericNotice };
  }

  /**
   * US-AUTH-004: Requests a password reset OTP.
   */
  async forgotPassword(
    dto: ForgotPasswordDto,
    locale: Locale = 'vi',
    clientPlatform?: string,
    attestation?: MobileAttestationInput,
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;
    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableException(t.auth.emailDeliveryUnavailable);
    }

    await this.assertBotProtection({
      turnstileToken: dto.turnstileToken,
      clientPlatform,
      attestation,
      t,
    });

    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (user && user.isActivated && !user.deletedAt) {
      const cooldownKey = `otp:cooldown:PASSWORD_RESET:${email}`;
      const isInCooldown = await this.redis.get(cooldownKey);

      if (!isInCooldown) {
        const otp = this.generateNumericOtp();
        await this.redis.set(`otp:forgot:${email}`, otp, 300);
        await this.redis.del(`otp:attempts:forgot:${email}`);
        await this.redis.set(cooldownKey, '1', 60);
        await this.mailService.sendPasswordResetOtp(email, otp, user.profile?.displayName, locale);
      }
    }

    // Always return neutral message for security (prevents account enumeration)
    return {
      message: t.auth.resetOtpGenericNotice,
    };
  }

  /**
   * US-AUTH-004: Resets user password using verified OTP and revokes all active sessions.
   */
  async resetPassword(
    dto: ResetPasswordDto,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;
    const email = dto.email.toLowerCase();
    const otpKey = `otp:forgot:${email}`;
    const attemptKey = `otp:attempts:forgot:${email}`;

    const storedOtp = await this.redis.get(otpKey);
    if (!storedOtp) {
      throw new BadRequestException(t.auth.otpExpiredOrNotFound);
    }

    const attempts = Number(await this.redis.get(attemptKey)) || 0;
    if (attempts >= 5) {
      await this.redis.del(otpKey);
      await this.redis.del(attemptKey);
      throw new BadRequestException(t.auth.otpMaxAttemptsExceeded);
    }

    if (storedOtp !== dto.otp) {
      await this.redis.incr(attemptKey);
      await this.redis.expire(attemptKey, 300);
      throw new BadRequestException(t.auth.otpIncorrect);
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException(t.auth.invalidResetRequest);
    }

    const newPasswordHash = await this.hashPassword(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      // Update password
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash },
      });

      // Revoke all existing sessions for this user on password reset
      await tx.refreshToken.updateMany({
        where: { userId: user.id },
        data: { isRevoked: true },
      });
    });

    // Clean up Redis keys and invalidate prior access tokens
    await this.redis.del(otpKey);
    await this.redis.del(attemptKey);
    await markCredentialsChanged(this.redis, user.id);

    return {
      message: t.auth.passwordResetSuccess,
    };
  }

  // ---------------------------------------------------------------------------
  // Password OTP step-up (issue #247): a 6-digit code emailed to the account
  // address, in its own Redis namespace (otp:password:*) with the same TTL,
  // attempt cap and resend cooldown as the registration / forgot flows.
  // ---------------------------------------------------------------------------
  private passwordOtpKeys(email: string) {
    const normalized = email.toLowerCase();
    return {
      otpKey: `otp:password:${normalized}`,
      attemptKey: `otp:attempts:password:${normalized}`,
      cooldownKey: `otp:cooldown:PASSWORD_CHANGE:${normalized}`,
    };
  }

  /**
   * Single-use OTP consumption (PR #256 review): the read, attempt check,
   * compare and delete happen in ONE Lua script, so two concurrent
   * requests carrying the same code cannot both pass — the first consume
   * deletes the code and the second sees it as missing. The previous
   * read-verify-then-delete-later flow left exactly that race open.
   */
  private static readonly CONSUME_PASSWORD_OTP_SCRIPT = `
local stored = redis.call('GET', KEYS[1])
if not stored then return 'missing' end
local attempts = tonumber(redis.call('GET', KEYS[2]) or '0')
if attempts >= tonumber(ARGV[2]) then
  redis.call('DEL', KEYS[1])
  redis.call('DEL', KEYS[2])
  return 'maxed'
end
if stored ~= ARGV[1] then
  redis.call('INCR', KEYS[2])
  redis.call('EXPIRE', KEYS[2], tonumber(ARGV[3]))
  return 'incorrect'
end
redis.call('DEL', KEYS[1])
redis.call('DEL', KEYS[2])
return 'ok'`;

  private async consumePasswordOtp(
    email: string,
    otpCode: string,
    t: (typeof locales)['vi'],
  ): Promise<void> {
    const { otpKey, attemptKey } = this.passwordOtpKeys(email);
    const result = String(
      await this.redis.eval(AuthService.CONSUME_PASSWORD_OTP_SCRIPT, [otpKey, attemptKey], [
        otpCode,
        '5',
        '300',
      ]),
    );
    switch (result) {
      case 'ok':
        return;
      case 'missing':
        throw new BadRequestException(t.auth.otpExpiredOrNotFound);
      case 'maxed':
        throw new BadRequestException(t.auth.otpMaxAttemptsExceeded);
      default:
        throw new BadRequestException(t.auth.otpIncorrect);
    }
  }

  /**
   * Issue #247: sends the password step-up OTP to the signed-in user's email.
   * Authenticated by definition, so no anti-enumeration handling is needed.
   */
  async requestPasswordOtp(
    userId: string,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;
    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableException(t.auth.emailDeliveryUnavailable);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException(t.auth.userNotFound);
    }

    const { otpKey, attemptKey, cooldownKey } = this.passwordOtpKeys(user.email);
    if (await this.redis.get(cooldownKey)) {
      throw new BadRequestException(t.auth.resendCooldown);
    }

    const otp = this.generateNumericOtp();
    await this.redis.set(otpKey, otp, 300); // 5 mins
    await this.redis.del(attemptKey); // Reset attempts
    await this.redis.set(cooldownKey, '1', 60); // 60s cooldown

    const delivered = await this.mailService.sendPasswordResetOtp(
      user.email,
      otp,
      user.profile?.displayName,
      locale,
    );
    if (!delivered) {
      throw new ServiceUnavailableException(t.auth.emailDeliveryUnavailable);
    }

    return { message: t.auth.passwordOtpSent };
  }

  /**
   * Issue #247: sets a first password for an account that has none (Google
   * sign-in). Gated by the email OTP step-up; revokes other sessions like
   * changePassword does.
   */
  async setPassword(
    userId: string,
    dto: SetPasswordDto,
    currentRefreshToken?: string,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException(t.auth.userNotFound);
    }

    if (user.passwordHash) {
      throw new BadRequestException(t.auth.passwordAlreadySet);
    }

    await this.consumePasswordOtp(user.email, dto.otpCode, t);

    const newPasswordHash = await this.hashPassword(dto.newPassword);
    const currentHash = currentRefreshToken ? this.hashToken(currentRefreshToken) : null;

    await this.prisma.$transaction(async (tx) => {
      // The "no password yet" condition is enforced again at write time
      // inside the transaction (PR #256 review): the conditional update
      // only matches while passwordHash is still null, so a concurrent
      // request that set a password first makes this write a no-op and
      // the whole transaction rolls back instead of overwriting it.
      const updated = await tx.user.updateMany({
        where: { id: userId, passwordHash: null },
        data: { passwordHash: newPasswordHash },
      });
      if (updated.count !== 1) {
        throw new BadRequestException(t.auth.passwordAlreadySet);
      }

      await tx.refreshToken.updateMany({
        where: {
          userId,
          isRevoked: false,
          ...(currentHash ? { tokenHash: { not: currentHash } } : {}),
        },
        data: { isRevoked: true },
      });
    });

    await markCredentialsChanged(this.redis, userId);

    return {
      message: t.auth.setPasswordSuccess,
    };
  }

  /**
   * ACC-10: Đổi mật khẩu khi đã đăng nhập (Change password in Settings).
   * Verifies current password plus the email OTP step-up (issue #247),
   * updates passwordHash, and revokes all other active sessions.
   */
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    currentRefreshToken?: string,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException(t.auth.userNotFound);
    }

    if (!user.passwordHash) {
      throw new BadRequestException(t.auth.invalidCredentials);
    }

    // OTP step-up first (issue #247): a wrong/expired code must not leak
    // whether the current password was correct. The code is consumed
    // atomically here (PR #256 review), so a mistyped current password
    // means requesting a fresh code — each password guess costs an OTP.
    await this.consumePasswordOtp(user.email, dto.otpCode, t);

    const isCurrentPasswordValid = await this.comparePassword(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!isCurrentPasswordValid) {
      throw new BadRequestException(t.auth.currentPasswordIncorrect);
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(t.auth.newPasswordSameAsCurrent);
    }

    const newPasswordHash = await this.hashPassword(dto.newPassword);
    const currentHash = currentRefreshToken ? this.hashToken(currentRefreshToken) : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });

      // Revoke all other active sessions (keeping current session if provided)
      await tx.refreshToken.updateMany({
        where: {
          userId,
          isRevoked: false,
          ...(currentHash ? { tokenHash: { not: currentHash } } : {}),
        },
        data: { isRevoked: true },
      });
    });

    await markCredentialsChanged(this.redis, userId);

    return {
      message: t.auth.changePasswordSuccess,
    };
  }

  /**
   * US-AUTH-002: Refresh Token Rotation with Token Reuse Detection.
   */
  async refreshTokens(
    dto: RefreshTokenDto,
    userAgent?: string,
    ipAddress?: string,
    locale: Locale = 'vi',
  ): Promise<AuthResponseData> {
    const t = locales[locale] || locales.vi;
    const refreshSecret = requireJwtSecret(this.configService, 'JWT_REFRESH_SECRET');

    let payload: { sub: string; email: string; globalRole: string; sessionRevision?: number };
    try {
      payload = await this.jwtService.verifyAsync(dto.refreshToken, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException(t.auth.invalidOrExpiredRefreshToken);
    }

    const tokenHash = this.hashToken(dto.refreshToken);
    const existingSession = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    // Token Reuse Detection: If an already revoked token is used, revoke all sessions immediately!
    if (existingSession && existingSession.isRevoked) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: payload.sub },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException(t.auth.securityAlertSessionRevoked);
    }

    if (!existingSession || existingSession.expiresAt < new Date()) {
      throw new UnauthorizedException(t.auth.invalidOrExpiredRefreshToken);
    }

    // Revoke old token and rotate
    await this.prisma.refreshToken.update({
      where: { id: existingSession.id },
      data: { isRevoked: true },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: true },
    });

    if (!user || !user.isActivated || user.deletedAt || user.suspendedAt ||
        (user.sessionsValidAfter && payload.sessionRevision !== user.sessionsValidAfter.getTime())) {
      throw new UnauthorizedException(t.auth.accountInactiveOrNotFound);
    }

    const newTokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      globalRole: user.globalRole,
      sessionRevision: user.sessionsValidAfter?.getTime(),
    });

    await this.storeRefreshToken(user.id, newTokens.refreshToken, userAgent, ipAddress);

    return {
      user: {
        id: user.id,
        email: user.email,
        globalRole: user.globalRole as GlobalRole,
        hasPassword: Boolean(user.passwordHash),
        profile: user.profile
          ? {
              ...user.profile,
              dateOfBirth: user.profile.dateOfBirth?.toISOString() || null,
              updatedAt: user.profile.updatedAt.toISOString(),
            }
          : null,
      },
      tokens: newTokens,
    };
  }

  /**
   * Revoke session on logout.
   */
  async logout(
    userId: string,
    refreshToken?: string,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;
    if (refreshToken) {
      const tokenHash = this.hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { userId, tokenHash },
        data: { isRevoked: true },
      });
    } else {
      await this.prisma.refreshToken.updateMany({
        where: { userId },
        data: { isRevoked: true },
      });
    }

    return { message: t.auth.loggedOutSuccess };
  }

  /**
   * Updates user profile (handle/nickname, displayName, avatarUrl, bio, dateOfBirth).
   */
  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
    locale: Locale = 'vi',
  ): Promise<AuthUserData> {
    const t = locales[locale] || locales.vi;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException(t.auth.accountInactiveOrNotFound);
    }

    let normalizedHandle: string | undefined = undefined;
    if (dto.handle !== undefined) {
      if (dto.handle === null || dto.handle.trim() === '') {
        normalizedHandle = user.profile?.handle || (await this.generateDefaultHandle(user.profile?.displayName || 'user'));
      } else {
        const cleaned = dto.handle.trim().toLowerCase().replace(/^@/, '');
        const existing = await this.prisma.userProfile.findFirst({
          where: {
            handle: cleaned,
            userId: { not: userId },
          },
        });
        if (existing) {
          throw new ConflictException(t.auth.handleTaken);
        }
        normalizedHandle = cleaned;
      }
    }

    const updatedProfile = await this.prisma.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        handle: normalizedHandle || (await this.generateDefaultHandle(dto.displayName || 'user')),
        displayName: dto.displayName || user.email.split('@')[0] || 'User',
        avatarUrl: dto.avatarUrl,
        bio: dto.bio,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
      },
      update: {
        ...(normalizedHandle !== undefined && { handle: normalizedHandle }),
        ...(dto.displayName !== undefined && { displayName: dto.displayName }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
        ...(dto.dateOfBirth !== undefined && {
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
        }),
      },
    });

    return {
      id: user.id,
      email: user.email,
      globalRole: user.globalRole as GlobalRole,
      profile: {
        ...updatedProfile,
        dateOfBirth: updatedProfile.dateOfBirth?.toISOString() || null,
        updatedAt: updatedProfile.updatedAt.toISOString(),
      },
    };
  }

  /**
   * Searches users by @handle or displayName.
   * STRICT PRIVACY GUARANTEE: Never searches by or returns email addresses.
   */
  async searchPublicUsers(
    query?: string,
    currentUserId?: string,
  ): Promise<PublicUserEntity[]> {
    const trimmed = (query || '').trim().replace(/^@/, '');
    if (!trimmed) {
      return [];
    }

    const users = await this.prisma.user.findMany({
      where: {
        isActivated: true,
        deletedAt: null,
        ...(currentUserId && { id: { not: currentUserId } }),
        OR: [
          {
            profile: {
              handle: {
                contains: trimmed,
                mode: 'insensitive',
              },
            },
          },
          {
            profile: {
              displayName: {
                contains: trimmed,
                mode: 'insensitive',
              },
            },
          },
        ],
      },
      include: {
        profile: true,
      },
      take: 20,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return users
      .filter((u) => u.profile)
      .map((u) => ({
        id: u.id,
        handle: u.profile?.handle || `user_${u.id.slice(-6)}`,
        displayName: u.profile?.displayName || 'User',
        avatarUrl: u.profile?.avatarUrl || null,
        bio: u.profile?.bio || null,
      }));
  }

  /**
   * Helper to parse userAgent into DeviceType, Browser, and OS.
   */
  parseUserAgent(userAgent?: string | null): {
    deviceType: 'MOBILE' | 'DESKTOP' | 'TABLET' | 'UNKNOWN';
    browser: string;
    os: string;
  } {
    if (!userAgent) {
      return { deviceType: 'UNKNOWN', browser: 'Unknown Browser', os: 'Unknown OS' };
    }
    const ua = userAgent.toLowerCase();
    const isNativeIos = ua.includes('cfnetwork') || ua.includes('darwin');
    const isNativeAndroid =
      ua.includes('okhttp') || ua.includes('dalvik') || ua.includes('expo');
    const isNativeApp =
      ua.includes('circle mobile app') || isNativeIos || isNativeAndroid;

    let deviceType: 'MOBILE' | 'DESKTOP' | 'TABLET' | 'UNKNOWN' = 'DESKTOP';
    if (ua.includes('tablet') || ua.includes('ipad')) {
      deviceType = 'TABLET';
    } else if (
      ua.includes('mobile') ||
      ua.includes('iphone') ||
      ua.includes('android') ||
      isNativeApp
    ) {
      deviceType = 'MOBILE';
    }

    let os = 'Unknown OS';
    if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios')) {
      os = 'iOS';
    } else if (isNativeIos) {
      os = 'iOS App';
    } else if (isNativeAndroid) {
      os = 'Android App';
    } else if (ua.includes('android')) {
      os = 'Android';
    } else if (ua.includes('mac os') || ua.includes('macintosh')) {
      os = 'macOS';
    } else if (ua.includes('windows')) {
      os = 'Windows';
    } else if (ua.includes('linux')) {
      os = 'Linux';
    }

    let browser = 'Unknown Browser';
    if (isNativeApp) {
      browser = 'Circle Mobile App';
    } else if (ua.includes('edg/')) {
      browser = 'Edge';
    } else if (ua.includes('chrome/') || ua.includes('crios/')) {
      browser = 'Chrome';
    } else if (ua.includes('safari/') && !ua.includes('chrome')) {
      browser = 'Safari';
    } else if (ua.includes('firefox/') || ua.includes('fxios/')) {
      browser = 'Firefox';
    }

    return { deviceType, browser, os };
  }

  /**
   * Retrieves active sessions for a user, marking the current session.
   */
  async getUserSessions(userId: string, currentRefreshToken?: string): Promise<SessionEntity[]> {
    const currentHash = currentRefreshToken ? this.hashToken(currentRefreshToken) : null;
    const now = new Date();

    const activeTokens = await this.prisma.refreshToken.findMany({
      where: {
        userId,
        isRevoked: false,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });

    return activeTokens.map((token, index) => {
      const { deviceType, browser, os } = this.parseUserAgent(token.userAgent);
      const isCurrent = currentHash ? token.tokenHash === currentHash : index === 0;

      return {
        id: token.id,
        deviceType,
        browser,
        os,
        ipAddress: token.ipAddress,
        isCurrent,
        createdAt: token.createdAt.toISOString(),
        expiresAt: token.expiresAt.toISOString(),
      };
    });
  }

  /**
   * Revokes a specific remote session.
   */
  async revokeSession(
    userId: string,
    sessionId: string,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;

    const session = await this.prisma.refreshToken.findFirst({
      where: {
        id: sessionId,
        userId,
      },
    });

    if (!session || session.isRevoked) {
      throw new NotFoundException(t.auth.sessionNotFound);
    }

    await this.prisma.refreshToken.update({
      where: { id: sessionId },
      data: { isRevoked: true },
    });

    await markSessionRevoked(this.redis, sessionId);

    return { message: t.auth.revokeSessionSuccess };
  }

  /**
   * Revokes all other active sessions, keeping only the current one.
   */
  async revokeOtherSessions(
    userId: string,
    currentRefreshToken?: string,
    locale: Locale = 'vi',
  ): Promise<{ message: string }> {
    const t = locales[locale] || locales.vi;
    const currentHash = currentRefreshToken ? this.hashToken(currentRefreshToken) : null;

    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        isRevoked: false,
        ...(currentHash ? { tokenHash: { not: currentHash } } : {}),
      },
      data: { isRevoked: true },
    });

    return { message: t.auth.revokeAllOtherSuccess };
  }
}

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
