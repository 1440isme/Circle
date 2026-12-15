import { GoogleAuthController } from './google-auth.controller';

describe(GoogleAuthController.name, () => {
  let controller: GoogleAuthController;
  let googleService: any;

  beforeEach(() => {
    googleService = {
      isEnabled: jest.fn((p: string) => p === 'mobile'),
      start: jest.fn().mockResolvedValue({ authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth' }),
      callback: jest.fn().mockResolvedValue('https://joincircle.live/login?proof=abc'),
      finish: jest.fn().mockResolvedValue({ accessToken: 'jwt-token' }),
    };
    controller = new GoogleAuthController(googleService);
  });

  it('returns status for web and mobile platforms', () => {
    expect(controller.status('mobile')).toEqual({ success: true, data: { enabled: true } });
    expect(controller.status('web')).toEqual({ success: true, data: { enabled: false } });
    expect(controller.status(undefined)).toEqual({ success: true, data: { enabled: false } });
  });

  it('starts Google OAuth flow with resolved locale', async () => {
    const res = await controller.start({ platform: 'web' }, '127.0.0.1', 'en');
    expect(googleService.start).toHaveBeenCalledWith('web', '127.0.0.1', 'en');
    expect(res).toEqual({ success: true, data: { authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth' } });
  });

  it('redirects callback to returned URL', async () => {
    const res = await controller.callback('state-1', 'code-1');
    expect(googleService.callback).toHaveBeenCalledWith('state-1', 'code-1');
    expect(res).toEqual({ url: 'https://joincircle.live/login?proof=abc' });
  });

  it('finishes OAuth flow and returns token payload', async () => {
    const proof = 'a'.repeat(43);
    const res = await controller.finish({ proof, password: 'secret' }, '127.0.0.1', 'Chrome', 'vi');
    expect(googleService.finish).toHaveBeenCalledWith(proof, 'secret', 'Chrome', '127.0.0.1', 'vi');
    expect(res).toEqual({ success: true, data: { accessToken: 'jwt-token' } });
  });
});
