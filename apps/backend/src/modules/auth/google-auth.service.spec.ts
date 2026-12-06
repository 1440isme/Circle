import type { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { AuthService } from './auth.service';
import { GoogleAuthService } from './google-auth.service';

describe('GoogleAuthService', () => {
  const settings = {
    GOOGLE_OAUTH_CLIENT_ID: 'test-client',
    GOOGLE_OAUTH_CLIENT_SECRET: 'test-secret',
    GOOGLE_OAUTH_REDIRECT_URI: 'https://api.example.com/api/v1/auth/google/callback',
    GOOGLE_OAUTH_WEB_ORIGIN: 'https://app.example.com',
  };

  const subject = 'google-subject';
  const email = 'member@gmail.com';
  const avatarUrl = 'https://lh3.googleusercontent.com/example=s96-c';
  const loginIdentity = { subject, email, displayName: 'Circle Member', authoritativeEmail: true };
  const user = {
    id: 'circle-user', email, globalRole: 'USER', isActivated: true, passwordHash: 'hash',
    profile: null, googleSubject: null, suspendedAt: null, deletedAt: null,
  };
  const providerProof = 'c'.repeat(43);
  const resultKey = `oauth:google:result:${createHash('sha256').update(providerProof).digest('base64url')}`;
  const session = { user: { id: user.id }, tokens: { refreshToken: 'session' } };

  let store: Map<string, string>;
  let service: GoogleAuthService;
  let config: Map<string, string | undefined>;
  let prisma: {
    user: { findUnique: jest.Mock; create: jest.Mock; update: jest.Mock };
    userProfile: { updateMany: jest.Mock };
  };
  let auth: { comparePassword: jest.Mock; generateDefaultHandle: jest.Mock; issueUserSession: jest.Mock };
  let fetcher: jest.SpyInstance;
  let verifyIdToken: jest.SpyInstance;

  beforeEach(() => {
    store = new Map();
    const counter = {
      incr: jest.fn().mockReturnThis(),
      expire: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([[null, 1], [null, 1]]),
    };
    const client = {
      multi: () => counter,
      set: async (key: string, value: string) => store.set(key, value),
      get: async (key: string) => store.get(key),
      getdel: async (key: string) => {
        const value = store.get(key);
        store.delete(key);
        return value;
      },
    };
    prisma = { user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() }, userProfile: { updateMany: jest.fn() } };
    auth = {
      comparePassword: jest.fn(),
      generateDefaultHandle: jest.fn().mockResolvedValue('circle_member'),
      issueUserSession: jest.fn().mockResolvedValue(session),
    };
    fetcher = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, json: async () => ({ id_token: 'google-token' }),
    } as Response);
    verifyIdToken = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken');

    config = new Map(Object.entries(settings));
    service = new GoogleAuthService(
      { get: (key: string) => config.get(key) } as ConfigService,
      { getClient: () => client } as unknown as RedisService,
      prisma as unknown as PrismaService,
      auth as unknown as AuthService,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['web', 'https://app.example.com/login?google=ready'],
    ['mobile', 'circle://login?google=ready'],
  ] as const)('binds the %s callback to the initiating client', async (platform, returnUrl) => {
    const { url, proof } = await service.start(platform, '127.0.0.1', 'en');
    const params = new URL(url).searchParams;
    const state = params.get('state');
    expect(url).not.toContain(proof);
    expect(params.get('code_challenge_method')).toBe('S256');
    verifyIdToken.mockResolvedValue({ getPayload: () => ({
      sub: subject, email, email_verified: true, nonce: params.get('nonce'), picture: avatarUrl,
    }) });

    await expect(service.callback(state, 'google-code')).resolves.toBe(returnUrl);
    expect(fetcher).toHaveBeenCalledWith('https://oauth2.googleapis.com/token', expect.objectContaining({
      body: expect.any(URLSearchParams),
    }));
    const body = fetcher.mock.calls[0][1].body as URLSearchParams;
    expect(createHash('sha256').update(body.get('code_verifier')!).digest('base64url'))
      .toBe(params.get('code_challenge'));
    expect(verifyIdToken).toHaveBeenCalledWith({ idToken: 'google-token', audience: settings.GOOGLE_OAUTH_CLIENT_ID });

    await expect(service.callback(state, 'google-code')).rejects.toMatchObject({ status: 400 });
    await expect(service.finish(providerProof, undefined, undefined, '127.0.0.1', 'en'))
      .rejects.toMatchObject({ status: 401 });
    const profile = { avatarUrl: null };
    prisma.user.findUnique.mockResolvedValue({ ...user, googleSubject: subject, profile });
    prisma.userProfile.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.finish(proof, undefined, undefined, '127.0.0.1', 'en')).resolves.toBe(session);
    expect(auth.issueUserSession).toHaveBeenCalledWith(expect.objectContaining({ profile: { avatarUrl } }), undefined, '127.0.0.1');
    await expect(service.finish(proof, undefined, undefined, '127.0.0.1', 'en'))
      .rejects.toMatchObject({ status: 401 });
  });

  it.each([
    undefined,
    'http://192.168.1.187:4000/api/v1/auth/google/callback',
    'https://localhost/api/v1/auth/google/callback',
    'https://192.168.1.187/api/v1/auth/google/callback',
  ])('keeps local web sign-in enabled when mobile callback %s is unusable', async (mobileUri) => {
    const localWebUri = 'http://localhost:4000/api/v1/auth/google/callback';
    config.set('GOOGLE_OAUTH_REDIRECT_URI', localWebUri);
    config.set('GOOGLE_OAUTH_MOBILE_REDIRECT_URI', mobileUri);

    expect(service.isEnabled('web')).toBe(true);
    expect(service.isEnabled('mobile')).toBe(false);
    await expect(service.start('mobile', '127.0.0.1', 'en')).rejects.toMatchObject({ status: 503 });
    const { url } = await service.start('web', '127.0.0.1', 'en');
    expect(new URL(url).searchParams.get('redirect_uri')).toBe(localWebUri);
  });

  it('exchanges the mobile code with the HTTPS callback used to start the authorization', async () => {
    const mobileUri = 'https://mobile.example.com/api/v1/auth/google/callback';
    config.set('GOOGLE_OAUTH_REDIRECT_URI', 'http://localhost:4000/api/v1/auth/google/callback');
    config.set('GOOGLE_OAUTH_MOBILE_REDIRECT_URI', mobileUri);

    expect(service.isEnabled('mobile')).toBe(true);
    const { url } = await service.start('mobile', '127.0.0.1', 'en');
    const params = new URL(url).searchParams;
    expect(params.get('redirect_uri')).toBe(mobileUri);

    config.set('GOOGLE_OAUTH_MOBILE_REDIRECT_URI', 'https://other.example.com/api/v1/auth/google/callback');
    verifyIdToken.mockResolvedValue({ getPayload: () => ({
      sub: subject, email, email_verified: true, nonce: params.get('nonce'),
    }) });
    await expect(service.callback(params.get('state'), 'google-code')).resolves.toBe('circle://login?google=ready');
    const body = fetcher.mock.calls[0][1].body as URLSearchParams;
    expect(body.get('redirect_uri')).toBe(mobileUri);
  });

  it('rejects a Google response with a mismatched nonce', async () => {
    const { url, proof } = await service.start('web', '127.0.0.1', 'en');
    const state = new URL(url).searchParams.get('state');
    verifyIdToken.mockResolvedValue({ getPayload: () => ({
      sub: subject, email, email_verified: true, nonce: 'wrong-nonce',
    }) });
    await expect(service.callback(state, 'google-code')).resolves.toBe('https://app.example.com/login?google=failed');
    await expect(service.finish(proof, undefined, undefined, '127.0.0.1', 'en'))
      .rejects.toMatchObject({ status: 401 });
  });

  it('creates an activated account without a password for an authoritative Google email', async () => {
    store.set(resultKey, JSON.stringify({ ...loginIdentity, avatarUrl }));
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ ...user, googleSubject: subject, passwordHash: null });

    await expect(service.finish(providerProof, undefined, 'browser', '127.0.0.1', 'en')).resolves.toBe(session);
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        email, googleSubject: subject, isActivated: true,
        profile: { create: { displayName: 'Circle Member', handle: 'circle_member', avatarUrl } },
      },
      include: { profile: true },
    });
  });

  it('keeps an existing custom avatar when signing in through Google', async () => {
    store.set(resultKey, JSON.stringify({ ...loginIdentity, avatarUrl }));
    const profile = { avatarUrl: 'https://example.com/custom.png' };
    prisma.user.findUnique.mockResolvedValue({ ...user, googleSubject: subject, profile });
    await expect(service.finish(providerProof, undefined, undefined, '127.0.0.1', 'en')).resolves.toBe(session);
    expect(prisma.userProfile.updateMany).not.toHaveBeenCalled();
    expect(auth.issueUserSession).toHaveBeenCalledWith(expect.objectContaining({ profile }), undefined, '127.0.0.1');
  });

  it('signs in an existing Google-only account without a password hash', async () => {
    store.set(resultKey, JSON.stringify(loginIdentity));
    const googleOnlyUser = { ...user, googleSubject: subject, passwordHash: null };
    prisma.user.findUnique.mockResolvedValue(googleOnlyUser);

    await expect(service.finish(providerProof, undefined, undefined, '127.0.0.1', 'en')).resolves.toBe(session);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { googleSubject: subject },
      include: { profile: true },
    });
    expect(auth.comparePassword).not.toHaveBeenCalled();
    expect(auth.issueUserSession).toHaveBeenCalledWith(googleOnlyUser, undefined, '127.0.0.1');
  });

  it('requires the existing CIRCLE password before linking', async () => {
    store.set(resultKey, JSON.stringify(loginIdentity));
    prisma.user.findUnique.mockImplementation(async ({ where }) => where.email ? user : null);
    await expect(service.finish(providerProof, undefined, undefined, '127.0.0.1', 'en'))
      .resolves.toEqual({ requiresPassword: true });
    expect(auth.issueUserSession).not.toHaveBeenCalled();

    auth.comparePassword.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(service.finish(providerProof, 'incorrect', undefined, '127.0.0.1', 'en'))
      .rejects.toMatchObject({ status: 401 });
    expect(prisma.user.update).not.toHaveBeenCalled();

    prisma.user.update.mockResolvedValue({ ...user, googleSubject: subject });
    await expect(service.finish(providerProof, 'correct', undefined, '127.0.0.1', 'en')).resolves.toBe(session);
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: user.id,
        AND: expect.objectContaining({ passwordHash: user.passwordHash, googleSubject: null }),
      },
      data: { googleSubject: subject },
    }));
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it.each([
    { globalRole: 'ADMIN' }, { suspendedAt: new Date() }, { isActivated: false }, { deletedAt: new Date() },
  ])('rejects a linked account with restricted access (%p)', async (restrictions) => {
    store.set(resultKey, JSON.stringify(loginIdentity));
    prisma.user.findUnique.mockResolvedValue({ ...user, googleSubject: subject, ...restrictions });
    await expect(service.finish(providerProof, undefined, undefined, '127.0.0.1', 'en'))
      .rejects.toMatchObject({ status: 401 });
    expect(auth.issueUserSession).not.toHaveBeenCalled();
  });

  it('requires independent email verification when Google does not manage the email address', async () => {
    store.set(resultKey, JSON.stringify({ ...loginIdentity, authoritativeEmail: false }));
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.finish(providerProof, undefined, undefined, '127.0.0.1', 'en'))
      .rejects.toMatchObject({ status: 401 });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
});
