import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { TurnstileService } from './turnstile.service';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { AttestationService } from './attestation/attestation.service';
import { MailService } from '../mail/mail.service';
import { GlobalRole } from '@circle/types';

describe('AuthService — Full Test Suite (TC-AUTH-001 to TC-AUTH-006)', () => {
  it('reports suspension only after the correct password is verified', async () => {
    const password = 'SecurePassword123!';
    prisma.user.findUnique.mockResolvedValue({ ...mockUser, suspendedAt: new Date(), passwordHash: await bcrypt.hash(password, 4) });
    await expect(service.login({ email: mockUser.email, password: 'wrong-password' })).rejects.toMatchObject({ response: { message: 'Email hoặc mật khẩu không chính xác.' } });
    await expect(service.login({ email: mockUser.email, password })).rejects.toMatchObject({ response: { code: 'ACCOUNT_SUSPENDED' } });
  });

  it('does not create a password account while SMTP is unavailable', async () => {
    mailService.isConfigured.mockReturnValue(false);
    await expect(service.register({
      email: 'test@example.com',
      displayName: 'Test User',
      password: 'ExamplePassword123!',
    })).rejects.toMatchObject({ status: 503 });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  let service: AuthService;
  let prisma: any;
  let redis: any;
  let mailService: any;
  let jwtService: any;
  let configService: any;
  let turnstileService: any;
  let attestationService: any;

  const mockUser = {
    id: 'user-cuid-1',
    email: 'test@example.com',
    passwordHash: '$2b$12$e8Yk23Kx56Qz.mockHashedPasswordCost12',
    isActivated: true,
    globalRole: GlobalRole.USER,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    profile: {
      id: 'profile-cuid-1',
      userId: 'user-cuid-1',
      displayName: 'Test User',
      avatarUrl: null,
      bio: null,
      dateOfBirth: null,
      updatedAt: new Date(),
    },
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      userProfile: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(prisma)),
    };

    redis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      incr: jest.fn(),
      expire: jest.fn(),
      eval: jest.fn(),
    };

    mailService = {
      isConfigured: jest.fn().mockReturnValue(true),
      sendOtpVerification: jest.fn().mockResolvedValue(true),
      sendPasswordResetOtp: jest.fn().mockResolvedValue(true),
    };

    jwtService = {
      signAsync: jest.fn((_payload, options) => {
        if (options?.secret?.includes('refresh')) {
          return Promise.resolve('mock-refresh-token');
        }
        return Promise.resolve('mock-access-token');
      }),
      verifyAsync: jest.fn(),
    };

    configService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          JWT_ACCESS_SECRET: 'test-jwt-access-secret-32-chars-key',
          JWT_REFRESH_SECRET: 'test-jwt-refresh-secret-32-chars-key',
          JWT_ACCESS_EXPIRES_IN: '15m',
          JWT_REFRESH_EXPIRES_IN: '7d',
        };
        return config[key];
      }),
    };

    turnstileService = {
      isEnabled: jest.fn().mockReturnValue(false),
      validateToken: jest.fn().mockResolvedValue(true),
    };

    attestationService = {
      verifyMobileAttestation: jest.fn().mockResolvedValue(false),
      issueChallenge: jest.fn().mockResolvedValue({ nonce: 'test-nonce' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
        { provide: MailService, useValue: mailService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
        { provide: TurnstileService, useValue: turnstileService },
        { provide: AttestationService, useValue: attestationService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.spyOn(service, 'hashPassword').mockResolvedValue('$2b$12$mockHashedPasswordForFastTests');
  });

  describe('US-AUTH-001 & US-AUTH-004: User Registration (TC-AUTH-001)', () => {
    it('should register a new user as unactivated, generate OTP, store in Redis, and send email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ ...mockUser, isActivated: false });

      const dto = {
        email: 'test@example.com',
        password: 'SecurePassword123!',
        displayName: 'Test User',
      };

      const result = await service.register(dto, 'Mozilla/5.0', '127.0.0.1');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
      });
      expect(prisma.user.create).toHaveBeenCalled();
      expect(redis.set).toHaveBeenCalledWith(
        expect.stringContaining('otp:verify:test@example.com'),
        expect.any(String),
        300,
      );
      expect(mailService.sendOtpVerification).toHaveBeenCalled();
      expect(result.user.email).toBe('test@example.com');
      expect(result.tokens).toBeNull();
    });

    it('should throw 409 Conflict if email is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);

      const dto = {
        email: 'test@example.com',
        password: 'SecurePassword123!',
        displayName: 'Test User',
      };

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });

    it('should hash passwords with salt rounds = 12', async () => {
      (service.hashPassword as jest.Mock).mockRestore();
      const plainPassword = 'SuperSecretPassword!';
      const hash = await service.hashPassword(plainPassword);

      expect(hash).toBeDefined();
      expect(hash.startsWith('$2b$12$') || hash.startsWith('$2a$12$')).toBe(true);

      const isValid = await service.comparePassword(plainPassword, hash);
      expect(isValid).toBe(true);
    });
  });

  describe('US-AUTH-002: Dual-Token Login & Token Rotation (TC-AUTH-002)', () => {
    it('issues a revocable portal session without a refresh token for web Admin login', async () => {
      const password = 'SecurePassword123!';
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        globalRole: GlobalRole.ADMIN,
        passwordHash: await bcrypt.hash(password, 4),
      });
      const session = { incr: jest.fn().mockResolvedValue(1), expire: jest.fn(), set: jest.fn(), sadd: jest.fn() };
      redis.getClient = jest.fn().mockReturnValue(session);

      await expect(service.login({ email: mockUser.email, password })).rejects.toBeInstanceOf(UnauthorizedException);
      const result = await service.login({ email: mockUser.email, password }, undefined, undefined, 'vi', 'web');

      expect(result).toEqual({ admin: true, accessToken: 'mock-access-token', expiresIn: 900 });
      expect(jwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({ adminPortal: true, sub: mockUser.id }),
        expect.objectContaining({ jwtid: expect.any(String), expiresIn: 900 }),
      );
      expect(session.set).toHaveBeenCalledWith(
        expect.stringMatching(/^admin:session:/), mockUser.id, 'EX', 900,
      );
      expect(session.sadd).toHaveBeenCalledWith(
        `admin:sessions:${mockUser.id}`, expect.any(String),
      );
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('should login user with valid credentials and return Dual-token pair', async () => {
      const plainPassword = 'SecurePassword123!';
      const hashedPassword = await bcrypt.hash(plainPassword, 4);
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        isActivated: true,
        passwordHash: hashedPassword,
      });
      prisma.refreshToken.create.mockResolvedValue({ id: 'token-1' });

      const result = await service.login({
        email: 'test@example.com',
        password: plainPassword,
      });

      expect(result.user.email).toBe('test@example.com');
      expect(result.tokens.accessToken).toBe('mock-access-token');
      expect(result.tokens.refreshToken).toBe('mock-refresh-token');
    });

    it('should throw 401 Unauthorized if account is not activated', async () => {
      const plainPassword = 'SecurePassword123!';
      const hashedPassword = await bcrypt.hash(plainPassword, 4);
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        isActivated: false,
        passwordHash: hashedPassword,
      });

      await expect(
        service.login({
          email: 'test@example.com',
          password: plainPassword,
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw 401 Unauthorized on invalid password', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.login({
          email: 'test@example.com',
          password: 'WrongPassword',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('TC-AUTH-002-regression: rejects password login for an account without a password hash', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...mockUser, passwordHash: null });

      await expect(
        service.login({ email: mockUser.email, password: 'WrongPassword' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(jwtService.signAsync).not.toHaveBeenCalled();
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('should rotate refresh token and revoke old token on successful refresh', async () => {
      const rawToken = 'valid-refresh-token';
      const tokenHash = service.hashToken(rawToken);

      jwtService.verifyAsync.mockResolvedValue({
        sub: mockUser.id,
        email: mockUser.email,
        globalRole: mockUser.globalRole,
      });

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 5);

      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'old-token-id',
        userId: mockUser.id,
        tokenHash,
        isRevoked: false,
        expiresAt: futureDate,
      });

      prisma.refreshToken.update.mockResolvedValue({ id: 'old-token-id', isRevoked: true });
      prisma.user.findUnique.mockResolvedValue(mockUser);
      prisma.refreshToken.create.mockResolvedValue({ id: 'new-token-id' });

      const result = await service.refreshTokens({ refreshToken: rawToken });

      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'old-token-id' },
        data: { isRevoked: true },
      });
      expect(result.tokens.accessToken).toBe('mock-access-token');
      expect(result.tokens.refreshToken).toBe('mock-refresh-token');
    });

    it('should detect token reuse and revoke ALL sessions for the user', async () => {
      const reusedToken = 'reused-refresh-token';
      const tokenHash = service.hashToken(reusedToken);

      jwtService.verifyAsync.mockResolvedValue({
        sub: mockUser.id,
        email: mockUser.email,
        globalRole: mockUser.globalRole,
      });

      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'compromised-token-id',
        userId: mockUser.id,
        tokenHash,
        isRevoked: true,
        expiresAt: new Date(Date.now() + 100000),
      });

      await expect(
        service.refreshTokens({ refreshToken: reusedToken }),
      ).rejects.toThrow(UnauthorizedException);

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
        data: { isRevoked: true },
      });
    });
  });

  describe('US-AUTH-004: OTP Verification & Password Recovery (TC-AUTH-003 to TC-AUTH-006)', () => {
    it('does not issue a session for an already activated account via OTP verification', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);

      await expect(service.verifyOtp({ email: mockUser.email, otp: '000000' }))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('TC-AUTH-003: should verify OTP, activate user, and return tokens', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...mockUser, isActivated: false });
      redis.get.mockImplementation((key: string) => {
        if (key.includes('otp:verify:')) return Promise.resolve('123456');
        return Promise.resolve(null);
      });
      prisma.user.update.mockResolvedValue({ ...mockUser, isActivated: true });
      prisma.refreshToken.create.mockResolvedValue({ id: 'token-1' });

      const result = await service.verifyOtp({
        email: 'test@example.com',
        otp: '123456',
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: { isActivated: true },
        include: { profile: true },
      });
      expect(redis.del).toHaveBeenCalledWith('otp:verify:test@example.com');
      expect(result.tokens.accessToken).toBe('mock-access-token');
    });

    it('TC-AUTH-003: should throw 400 on incorrect OTP and increment attempt counter', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...mockUser, isActivated: false });
      redis.get.mockImplementation((key: string) => {
        if (key.includes('otp:verify:')) return Promise.resolve('123456');
        return Promise.resolve('1');
      });

      await expect(
        service.verifyOtp({
          email: 'test@example.com',
          otp: '999999',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(redis.incr).toHaveBeenCalled();
    });

    it('TC-AUTH-004: should resend OTP if cooldown is not active', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...mockUser, isActivated: false });
      redis.get.mockResolvedValue(null); // No cooldown

      const result = await service.resendOtp({ email: 'test@example.com' });

      expect(redis.set).toHaveBeenCalledWith(
        'otp:cooldown:VERIFICATION:test@example.com',
        '1',
        60,
      );
      expect(mailService.sendOtpVerification).toHaveBeenCalled();
      expect(result.message).toBeDefined();
    });

    it('TC-AUTH-004: should reject resend if cooldown is active', async () => {
      redis.get.mockResolvedValue('1'); // Cooldown active

      await expect(service.resendOtp({ email: 'test@example.com' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('TC-AUTH-005: should request forgot password OTP', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      redis.get.mockResolvedValue(null);

      const result = await service.forgotPassword({ email: 'test@example.com' });

      expect(mailService.sendPasswordResetOtp).toHaveBeenCalled();
      expect(result.message).toBeDefined();
    });

    it('TC-AUTH-006: should reset password, update hash, and revoke existing sessions', async () => {
      redis.get.mockImplementation((key: string) => {
        if (key.includes('otp:forgot:')) return Promise.resolve('654321');
        return Promise.resolve(null);
      });
      prisma.user.findUnique.mockResolvedValue(mockUser);
      prisma.user.update.mockResolvedValue(mockUser);
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.resetPassword({
        email: 'test@example.com',
        otp: '654321',
        newPassword: 'BrandNewSecurePassword123!',
      });

      expect(prisma.user.update).toHaveBeenCalled();
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
        data: { isRevoked: true },
      });
      expect(result.message).toBeDefined();
    });
  });

  describe('US-AUTH-005: User Profile Management (TC-AUTH-007)', () => {
    it('TC-AUTH-007: should update user profile display name, avatar, and bio', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      prisma.userProfile.upsert.mockResolvedValue({
        id: 'profile-1',
        userId: mockUser.id,
        displayName: 'Alex Binh Updated',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
        bio: 'Fullstack Engineer at CIRCLE',
        dateOfBirth: null,
        updatedAt: new Date(),
      });

      const result = await service.updateProfile(mockUser.id, {
        displayName: 'Alex Binh Updated',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
        bio: 'Fullstack Engineer at CIRCLE',
      });

      expect(prisma.userProfile.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: mockUser.id },
        }),
      );
      expect(result.id).toBe(mockUser.id);
      expect(result.profile?.displayName).toBe('Alex Binh Updated');
      expect(result.profile?.bio).toBe('Fullstack Engineer at CIRCLE');
    });
  });

  describe('ACC-10: Change Password in Settings (TC-AUTH-010)', () => {
    // Simulates the atomic Lua consume (PR #256 review): the stored code
    // is deleted by the first successful consume, so a second consume of
    // the same code reports 'missing' — exactly like real Redis.
    const stubValidPasswordOtp = () => {
      let stored: string | null = '123456';
      let attempts = 0;
      redis.eval.mockImplementation((_script: string, _keys: string[], args: string[]) => {
        if (stored === null) return Promise.resolve('missing');
        if (attempts >= 5) {
          stored = null;
          return Promise.resolve('maxed');
        }
        if (stored !== args[0]) {
          attempts += 1;
          return Promise.resolve('incorrect');
        }
        stored = null;
        return Promise.resolve('ok');
      });
    };

    it('TC-AUTH-010-01: should throw BadRequestException if current password does not match', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      stubValidPasswordOtp();
      jest.spyOn(service, 'comparePassword').mockResolvedValue(false);

      await expect(
        service.changePassword(mockUser.id, {
          currentPassword: 'WrongPassword123!',
          newPassword: 'BrandNewSecurePassword123!',
          confirmPassword: 'BrandNewSecurePassword123!',
          otpCode: '123456',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('TC-AUTH-010-02: should throw BadRequestException if new password equals current password', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      stubValidPasswordOtp();
      jest.spyOn(service, 'comparePassword').mockResolvedValue(true);

      await expect(
        service.changePassword(mockUser.id, {
          currentPassword: 'SamePassword123!',
          newPassword: 'SamePassword123!',
          confirmPassword: 'SamePassword123!',
          otpCode: '123456',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('TC-AUTH-010-03: should update password and revoke other sessions on success', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      stubValidPasswordOtp();
      jest.spyOn(service, 'comparePassword').mockResolvedValue(true);
      jest.spyOn(service, 'hashPassword').mockResolvedValue('$2a$12$newHashedPassword');
      prisma.user.update.mockResolvedValue(mockUser);
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 3 });

      const result = await service.changePassword(
        mockUser.id,
        {
          currentPassword: 'OldValidPassword123!',
          newPassword: 'BrandNewSecurePassword123!',
          confirmPassword: 'BrandNewSecurePassword123!',
          otpCode: '123456',
        },
        'current-refresh-token',
      );

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockUser.id },
          data: { passwordHash: '$2a$12$newHashedPassword' },
        }),
      );
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: mockUser.id,
            isRevoked: false,
          }),
          data: { isRevoked: true },
        }),
      );
      expect(result.message).toBeDefined();
    });
  });

  describe('Issue #247: Password OTP step-up and set-password', () => {
    const stubOtp = (initial: string | null) => {
      let stored: string | null = initial;
      let attempts = 0;
      redis.eval.mockImplementation((_script: string, _keys: string[], args: string[]) => {
        if (stored === null) return Promise.resolve('missing');
        if (attempts >= 5) {
          stored = null;
          return Promise.resolve('maxed');
        }
        if (stored !== args[0]) {
          attempts += 1;
          return Promise.resolve('incorrect');
        }
        stored = null;
        return Promise.resolve('ok');
      });
    };

    it('changePassword rejects a wrong OTP before checking the current password', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      stubOtp('123456');
      const compareSpy = jest.spyOn(service, 'comparePassword').mockResolvedValue(true);

      await expect(
        service.changePassword(mockUser.id, {
          currentPassword: 'OldValidPassword123!',
          newPassword: 'BrandNewSecurePassword123!',
          confirmPassword: 'BrandNewSecurePassword123!',
          otpCode: '654321',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(compareSpy).not.toHaveBeenCalled();
      expect(redis.eval).toHaveBeenCalledWith(
        expect.any(String),
        ['otp:password:test@example.com', 'otp:attempts:password:test@example.com'],
        ['654321', '5', '300'],
      );
    });

    it('changePassword rejects when no OTP was requested', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      stubOtp(null);

      await expect(
        service.changePassword(mockUser.id, {
          currentPassword: 'OldValidPassword123!',
          newPassword: 'BrandNewSecurePassword123!',
          confirmPassword: 'BrandNewSecurePassword123!',
          otpCode: '123456',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('setPassword sets a first password for a Google account and revokes other sessions', async () => {
      const googleUser = { ...mockUser, passwordHash: null, googleSubject: 'google-sub-1' };
      prisma.user.findUnique.mockResolvedValue(googleUser);
      stubOtp('123456');
      jest.spyOn(service, 'hashPassword').mockResolvedValue('$2a$12$firstHashedPassword');
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.setPassword(
        mockUser.id,
        {
          newPassword: 'BrandNewSecurePassword123!',
          confirmPassword: 'BrandNewSecurePassword123!',
          otpCode: '123456',
        },
        'current-refresh-token',
      );

      expect(prisma.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockUser.id, passwordHash: null },
          data: { passwordHash: '$2a$12$firstHashedPassword' },
        }),
      );
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: mockUser.id, isRevoked: false }),
          data: { isRevoked: true },
        }),
      );
      expect(redis.eval).toHaveBeenCalledWith(
        expect.any(String),
        ['otp:password:test@example.com', 'otp:attempts:password:test@example.com'],
        ['123456', '5', '300'],
      );
      expect(result.message).toBeDefined();
    });

    it('setPassword rejects accounts that already have a password', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      stubOtp('123456');

      await expect(
        service.setPassword(mockUser.id, {
          newPassword: 'BrandNewSecurePassword123!',
          confirmPassword: 'BrandNewSecurePassword123!',
          otpCode: '123456',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('setPassword rejects a wrong OTP without touching the password', async () => {
      const googleUser = { ...mockUser, passwordHash: null, googleSubject: 'google-sub-1' };
      prisma.user.findUnique.mockResolvedValue(googleUser);
      stubOtp('123456');

      await expect(
        service.setPassword(mockUser.id, {
          newPassword: 'BrandNewSecurePassword123!',
          confirmPassword: 'BrandNewSecurePassword123!',
          otpCode: '000000',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('requestPasswordOtp stores the code under the password namespace and emails it', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      redis.get.mockResolvedValue(null);

      const result = await service.requestPasswordOtp(mockUser.id);

      expect(redis.set).toHaveBeenCalledWith(
        'otp:password:test@example.com',
        expect.stringMatching(/^\d{6}$/),
        300,
      );
      expect(redis.set).toHaveBeenCalledWith('otp:cooldown:PASSWORD_CHANGE:test@example.com', '1', 60);
      expect(mailService.sendPasswordResetOtp).toHaveBeenCalledWith(
        'test@example.com',
        expect.stringMatching(/^\d{6}$/),
        'Test User',
        'vi',
      );
      expect(result.message).toBeDefined();
    });

    it('requestPasswordOtp enforces the 60s resend cooldown', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      redis.get.mockImplementation((key: string) =>
        Promise.resolve(key.startsWith('otp:cooldown:') ? '1' : null),
      );

      await expect(service.requestPasswordOtp(mockUser.id)).rejects.toThrow(BadRequestException);
      expect(mailService.sendPasswordResetOtp).not.toHaveBeenCalled();
    });

    it('two concurrent setPassword calls with the same OTP: exactly one succeeds (PR #256 review)', async () => {
      const googleUser = { ...mockUser, passwordHash: null, googleSubject: 'google-sub-1' };
      prisma.user.findUnique.mockResolvedValue(googleUser);
      stubOtp('123456');
      jest.spyOn(service, 'hashPassword').mockResolvedValue('$2a$12$firstHashedPassword');
      // The conditional write matches only while no password exists; the
      // second transaction observes the first one's write.
      let writes = 0;
      prisma.user.updateMany.mockImplementation(() => {
        writes += 1;
        return Promise.resolve({ count: writes === 1 ? 1 : 0 });
      });
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const dto = {
        newPassword: 'BrandNewSecurePassword123!',
        confirmPassword: 'BrandNewSecurePassword123!',
        otpCode: '123456',
      };
      const results = await Promise.allSettled([
        service.setPassword(mockUser.id, dto),
        service.setPassword(mockUser.id, dto),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(BadRequestException);
    });

    it('two concurrent changePassword calls with the same OTP: exactly one succeeds (PR #256 review)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      stubOtp('123456');
      jest.spyOn(service, 'comparePassword').mockResolvedValue(true);
      jest.spyOn(service, 'hashPassword').mockResolvedValue('$2a$12$newHashedPassword');
      prisma.user.update.mockResolvedValue(mockUser);
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const dto = {
        currentPassword: 'OldValidPassword123!',
        newPassword: 'BrandNewSecurePassword123!',
        confirmPassword: 'BrandNewSecurePassword123!',
        otpCode: '123456',
      };
      const results = await Promise.allSettled([
        service.changePassword(mockUser.id, dto),
        service.changePassword(mockUser.id, dto),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('Session Management', () => {
    it('TC-AUTH-SESSION-001: should parse user agent correctly', () => {
      const desktop = service.parseUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36');
      expect(desktop.deviceType).toBe('DESKTOP');
      expect(desktop.os).toBe('macOS');
      expect(desktop.browser).toBe('Chrome');

      const mobile = service.parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Circle Mobile App');
      expect(mobile.deviceType).toBe('MOBILE');
      expect(mobile.os).toBe('iOS');
      expect(mobile.browser).toBe('Circle Mobile App');

      const tablet = service.parseUserAgent('Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Safari/605.1.15');
      expect(tablet.deviceType).toBe('TABLET');
      expect(tablet.os).toBe('iOS');
      expect(tablet.browser).toBe('Safari');
    });

    it('TC-AUTH-SESSION-002: should retrieve user active sessions with current flag', async () => {
      const mockSessions = [
        {
          id: 'session-1',
          userId: mockUser.id,
          tokenHash: 'current-hash',
          userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/128.0.0.0',
          ipAddress: '127.0.0.1',
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 86400000),
          isRevoked: false,
        },
        {
          id: 'session-2',
          userId: mockUser.id,
          tokenHash: 'other-hash',
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS) Mobile Circle Mobile App',
          ipAddress: '192.168.1.187',
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 86400000),
          isRevoked: false,
        },
      ];

      (prisma.refreshToken.findMany as jest.Mock).mockResolvedValue(mockSessions);
      jest.spyOn(service, 'hashToken').mockReturnValue('current-hash');

      const result = await service.getUserSessions(mockUser.id, 'current-raw-token');

      expect(prisma.refreshToken.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: mockUser.id,
            isRevoked: false,
          }),
        }),
      );
      expect(result).toHaveLength(2);
      expect(result[0]!.id).toBe('session-1');
      expect(result[0]!.isCurrent).toBe(true);
      expect(result[1]!.id).toBe('session-2');
      expect(result[1]!.isCurrent).toBe(false);
    });

    it('TC-AUTH-SESSION-003: should revoke a specific remote session', async () => {
      (prisma.refreshToken.findFirst as jest.Mock).mockResolvedValue({
        id: 'session-target',
        userId: mockUser.id,
        isRevoked: false,
      });
      (prisma.refreshToken.update as jest.Mock).mockResolvedValue({
        id: 'session-target',
        isRevoked: true,
      });

      const result = await service.revokeSession(mockUser.id, 'session-target', 'vi');

      expect(prisma.refreshToken.findFirst).toHaveBeenCalledWith({
        where: { id: 'session-target', userId: mockUser.id },
      });
      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'session-target' },
        data: { isRevoked: true },
      });
      expect(result.message).toBeDefined();
    });

    it('TC-AUTH-SESSION-004: should throw NotFoundException when session does not exist or already revoked', async () => {
      (prisma.refreshToken.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.revokeSession(mockUser.id, 'non-existent-session', 'vi'),
      ).rejects.toThrow();
    });

    it('TC-AUTH-SESSION-005: should revoke all other sessions except current', async () => {
      (prisma.refreshToken.updateMany as jest.Mock).mockResolvedValue({ count: 3 });
      jest.spyOn(service, 'hashToken').mockReturnValue('current-token-hash');

      const result = await service.revokeOtherSessions(mockUser.id, 'current-raw-token', 'vi');

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: mockUser.id,
            isRevoked: false,
            tokenHash: { not: 'current-token-hash' },
          }),
          data: { isRevoked: true },
        }),
      );
      expect(result.message).toBeDefined();
    });
  });

  describe('Turnstile Bot Protection (TC-AUTH-TURNSTILE-001 & 002)', () => {
    it('TC-AUTH-TURNSTILE-001: should throw BadRequestException if Turnstile is enabled and token validation fails', async () => {
      turnstileService.isEnabled.mockReturnValue(true);
      turnstileService.validateToken.mockResolvedValue(false);

      const dto = {
        email: 'bot@example.com',
        password: 'Password123!',
        displayName: 'Bot User',
        turnstileToken: 'fake-bot-token',
      };

      await expect(service.register(dto as any, undefined, '127.0.0.1', 'vi')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('TC-AUTH-TURNSTILE-002: should proceed with registration when Turnstile token is valid', async () => {
      turnstileService.isEnabled.mockReturnValue(true);
      turnstileService.validateToken.mockResolvedValue(true);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ ...mockUser, isActivated: false });

      const dto = {
        email: 'human@example.com',
        password: 'Password123!',
        displayName: 'Human User',
        turnstileToken: 'valid-turnstile-token',
      };

      const result = await service.register(dto as any, undefined, '127.0.0.1', 'vi');
      expect(result).toBeDefined();
      expect(turnstileService.validateToken).toHaveBeenCalledWith('valid-turnstile-token', '127.0.0.1');
    });

    it('TC-AUTH-TURNSTILE-003 (issue #251, PR #260 review): a self-declared mobile header alone does NOT skip Turnstile', async () => {
      turnstileService.isEnabled.mockReturnValue(true);
      turnstileService.validateToken.mockResolvedValue(false);
      prisma.user.findUnique.mockResolvedValue(null);

      const dto = {
        email: 'spoofed@example.com',
        password: 'Pass' + 'word123!',
        displayName: 'Spoofed User',
      };

      // The x-client-platform header is a client claim: without a
      // verified attestation the request must face Turnstile like web.
      await expect(
        service.register(dto as any, undefined, '127.0.0.1', 'vi', 'mobile'),
      ).rejects.toThrow(BadRequestException);
      expect(attestationService.verifyMobileAttestation).not.toHaveBeenCalled();
      expect(turnstileService.validateToken).toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('TC-AUTH-TURNSTILE-004 (issue #251): mobile with a verified attestation skips Turnstile', async () => {
      turnstileService.isEnabled.mockReturnValue(true);
      turnstileService.validateToken.mockResolvedValue(false);
      attestationService.verifyMobileAttestation.mockResolvedValue(true);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ ...mockUser, isActivated: false });

      const dto = {
        email: 'mobile@example.com',
        password: 'Pass' + 'word123!',
        displayName: 'Mobile User',
      };
      const attestation = {
        platform: 'mobile',
        token: 'integrity-token',
        nonce: 'server-nonce',
        kind: 'play-integrity',
      };

      const result = await service.register(dto as any, undefined, '127.0.0.1', 'vi', 'mobile', attestation);
      expect(result).toBeDefined();
      expect(attestationService.verifyMobileAttestation).toHaveBeenCalledWith(attestation);
      expect(turnstileService.validateToken).not.toHaveBeenCalled();
    });

    it('TC-AUTH-TURNSTILE-005 (issue #251): mobile with an attestation that fails verification falls back to Turnstile', async () => {
      turnstileService.isEnabled.mockReturnValue(true);
      turnstileService.validateToken.mockResolvedValue(false);
      attestationService.verifyMobileAttestation.mockResolvedValue(false);
      prisma.user.findUnique.mockResolvedValue(null);

      const dto = {
        email: 'forged@example.com',
        password: 'Pass' + 'word123!',
        displayName: 'Forged User',
      };
      const attestation = {
        platform: 'mobile',
        token: 'forged-token',
        nonce: 'server-nonce',
        kind: 'play-integrity',
      };

      await expect(
        service.register(dto as any, undefined, '127.0.0.1', 'vi', 'mobile', attestation),
      ).rejects.toThrow(BadRequestException);
      expect(attestationService.verifyMobileAttestation).toHaveBeenCalledWith(attestation);
      expect(turnstileService.validateToken).toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('Unique Nickname / User Handle & Privacy-Preserving Discovery (TC-AUTH-HANDLE-001 to 004)', () => {
    it('TC-AUTH-HANDLE-001: should auto-generate unique default handle on registration', async () => {
      turnstileService.isEnabled.mockReturnValue(false);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.userProfile.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(({ data }: any) =>
        Promise.resolve({
          ...mockUser,
          profile: {
            ...mockUser.profile,
            handle: data.profile.create.handle,
          },
        }),
      );

      const dto = {
        email: 'newuser@example.com',
        password: 'Password123!',
        displayName: 'Công Bình',
      };

      const result = await service.register(dto as any, undefined, '127.0.0.1', 'vi');

      expect(result.user.profile?.handle).toBeDefined();
      expect(result.user.profile?.handle).toMatch(/^[a-z0-9_]+$/);
    });

    it('TC-AUTH-HANDLE-002: should update handle in profile when valid and unique', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      prisma.userProfile.findFirst.mockResolvedValue(null);
      prisma.userProfile.upsert.mockResolvedValue({
        ...mockUser.profile,
        handle: 'congbinh_dev',
        displayName: 'Cong Binh Dev',
      });

      const result = await service.updateProfile(
        mockUser.id,
        { handle: 'congbinh_dev', displayName: 'Cong Binh Dev' },
        'vi',
      );

      expect(result.profile?.handle).toBe('congbinh_dev');
      expect(prisma.userProfile.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            handle: 'congbinh_dev',
          }),
        }),
      );
    });

    it('TC-AUTH-HANDLE-003: should throw ConflictException when handle is already taken by another user', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      prisma.userProfile.findFirst.mockResolvedValue({
        id: 'other-profile-id',
        userId: 'other-user-id',
        handle: 'taken_handle',
      });

      await expect(
        service.updateProfile(mockUser.id, { handle: 'taken_handle' }, 'vi'),
      ).rejects.toThrow(ConflictException);
    });

    it('TC-AUTH-HANDLE-004: should search users by handle/displayName and never leak email', async () => {
      prisma.user.findMany = jest.fn().mockResolvedValue([
        {
          id: 'user-2',
          email: 'secret_email@example.com',
          profile: {
            handle: 'hanhninh',
            displayName: 'Hạnh Ninh',
            avatarUrl: 'https://example.com/avatar.jpg',
            bio: 'Hello CIRCLE',
          },
        },
      ]);

      const results = await service.searchPublicUsers('hanh', mockUser.id);

      expect(results).toHaveLength(1);
      expect(results[0]!.handle).toBe('hanhninh');
      expect(results[0]!.displayName).toBe('Hạnh Ninh');
      expect((results[0] as any).email).toBeUndefined(); // STRICT PRIVACY GUARANTEE
    });

    it('TC-AUTH-HANDLE-005: should return empty list when search query is empty, whitespace, or bare @', async () => {
      const resultsEmpty = await service.searchPublicUsers('', mockUser.id);
      const resultsWhitespace = await service.searchPublicUsers('   ', mockUser.id);
      const resultsAt = await service.searchPublicUsers('@', mockUser.id);

      expect(resultsEmpty).toEqual([]);
      expect(resultsWhitespace).toEqual([]);
      expect(resultsAt).toEqual([]);
    });
  });

  describe('parseUserAgent (B3 — native mobile UA recognition)', () => {
    it('recognizes iOS native clients (CFNetwork / Darwin) as MOBILE + iOS App', () => {
      expect(
        service.parseUserAgent('Circle/1.0 CFNetwork/1498.700.2 Darwin/23.6.0'),
      ).toEqual({
        deviceType: 'MOBILE',
        browser: 'Circle Mobile App',
        os: 'iOS App',
      });

      expect(service.parseUserAgent('Darwin/24.0.0')).toEqual({
        deviceType: 'MOBILE',
        browser: 'Circle Mobile App',
        os: 'iOS App',
      });
    });

    it('recognizes Android native clients (okhttp / Dalvik / Expo) as MOBILE + Android App', () => {
      expect(service.parseUserAgent('okhttp/4.12.0')).toEqual({
        deviceType: 'MOBILE',
        browser: 'Circle Mobile App',
        os: 'Android App',
      });

      expect(
        service.parseUserAgent('Dalvik/2.1.0 (Linux; U; Android 14; Pixel 8)'),
      ).toEqual({
        deviceType: 'MOBILE',
        browser: 'Circle Mobile App',
        os: 'Android App',
      });

      expect(service.parseUserAgent('Expo/2.31.0')).toEqual({
        deviceType: 'MOBILE',
        browser: 'Circle Mobile App',
        os: 'Android App',
      });
    });

    it('preserves standard desktop and mobile browser detection', () => {
      expect(
        service.parseUserAgent(
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
        ),
      ).toEqual({
        deviceType: 'DESKTOP',
        browser: 'Chrome',
        os: 'macOS',
      });

      expect(
        service.parseUserAgent(
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1',
        ),
      ).toEqual({
        deviceType: 'MOBILE',
        browser: 'Safari',
        os: 'iOS',
      });
    });
  });
});

