import { AuthController } from './auth.controller';

describe('AuthController', () => {
  it('delegates all auth endpoints to AuthService and wraps responses', async () => {
    const svc: any = {
      register: jest.fn().mockResolvedValue({ accessToken: 'a' }),
      login: jest.fn().mockResolvedValue({ accessToken: 'a' }),
      verifyOtp: jest.fn().mockResolvedValue({ accessToken: 'a' }),
      resendOtp: jest.fn().mockResolvedValue({ message: 'resent' }),
      forgotPassword: jest.fn().mockResolvedValue({ message: 'sent' }),
      resetPassword: jest.fn().mockResolvedValue({ message: 'reset' }),
      refreshTokens: jest.fn().mockResolvedValue({ accessToken: 'b' }),
      logout: jest.fn().mockResolvedValue({ message: 'bye' }),
      updateProfile: jest.fn().mockResolvedValue({ id: 'u1' }),
      changePassword: jest.fn().mockResolvedValue({ message: 'changed' }),
      searchPublicUsers: jest.fn().mockResolvedValue([]),
      getUserSessions: jest.fn().mockResolvedValue([]),
      revokeOtherSessions: jest.fn().mockResolvedValue({ message: 'revoked' }),
      revokeSession: jest.fn().mockResolvedValue({ message: 'revoked one' }),
    };
    const ctrl = new AuthController(svc);

    expect((await ctrl.register({} as any, 'ua', 'en', undefined, '1.1.1.1')).success).toBe(true);
    expect((await ctrl.login({} as any, 'ua', 'en', undefined, '1.1.1.1')).success).toBe(true);
    expect((await ctrl.webLogin({} as any, 'ua', 'en', '1.1.1.1')).data).toEqual({ accessToken: 'a' });
    expect((await ctrl.verifyOtp({} as any, 'ua', 'en', undefined, '1.1.1.1')).success).toBe(true);
    expect((await ctrl.resendOtp({} as any, 'en')).message).toBe('resent');
    expect((await ctrl.forgotPassword({} as any, 'en')).message).toBe('sent');
    expect((await ctrl.resetPassword({} as any, 'en')).message).toBe('reset');
    expect((await ctrl.refresh({} as any, 'ua', 'en', undefined, '1.1.1.1')).success).toBe(true);
    expect((await ctrl.logout('u1', { refreshToken: 'r' }, 'en')).message).toBe('bye');
    expect((await ctrl.getCurrentUser({ id: 'u1' } as any)).data).toEqual({ id: 'u1' });
    expect((await ctrl.updateProfile('u1', {} as any, 'en')).success).toBe(true);
    expect((await ctrl.changePassword('u1', {} as any, 'rt', 'en')).message).toBe('changed');
    expect((await ctrl.searchUsers('u1', 'alice')).data).toEqual([]);
    expect((await ctrl.getSessions('u1', 'rt')).data).toEqual([]);
    expect((await ctrl.revokeOtherSessions('u1', 'rt', 'en')).message).toBe('revoked');
    expect((await ctrl.revokeSession('u1', 's1', 'en')).message).toBe('revoked one');
  });

  it('loads user profile from Prisma in GET /auth/me when PrismaService is provided', async () => {
    const prisma: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u1',
          email: 'u1@circle.app',
          globalRole: 'USER',
          isActivated: true,
          deletedAt: null,
          suspendedAt: null,
          profile: {
            id: 'p1',
            userId: 'u1',
            displayName: 'Binh',
            handle: 'binh',
            avatarUrl: null,
            bio: null,
            dateOfBirth: null,
            updatedAt: new Date('2026-10-01T00:00:00.000Z'),
          },
        }),
      },
    };
    const ctrl = new AuthController({} as any, prisma);
    const res = await ctrl.getCurrentUser({ id: 'u1', email: 'u1@circle.app', globalRole: 'USER' } as any);
    expect(res.data.profile?.displayName).toBe('Binh');
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'u1' },
      include: { profile: true },
    });
  });
});
