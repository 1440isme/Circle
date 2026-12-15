import { generateKeyPairSync } from 'node:crypto';
import { PlayIntegrityVerifier } from './play-integrity.verifier';

describe(PlayIntegrityVerifier.name, () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const validServiceAccount = JSON.stringify({
    client_email: 'integrity@circle-test.iam.gserviceaccount.com',
    private_key: pem,
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function mockGoogleResponses(payload: unknown, oauthOk = true, decodeOk = true) {
    return jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('oauth2.googleapis.com')) {
        return {
          ok: oauthOk,
          status: oauthOk ? 200 : 500,
          json: async () => ({ access_token: 'tok-123', expires_in: 3600 }),
        } as any;
      }
      return {
        ok: decodeOk,
        status: decodeOk ? 200 : 400,
        json: async () => ({ tokenPayloadExternal: payload }),
      } as any;
    });
  }

  it('verifies a valid integrity token and caches the OAuth access token', async () => {
    const fetchMock = mockGoogleResponses({
      requestDetails: {
        requestPackageName: 'live.joincircle.app',
        nonce: 'nonce-abc',
        timestampMillis: String(Date.now()),
      },
      appIntegrity: {
        appRecognitionVerdict: 'PLAY_RECOGNIZED',
        packageName: 'live.joincircle.app',
      },
      deviceIntegrity: {
        deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'],
      },
    });

    const verifier = new PlayIntegrityVerifier({
      packageName: 'live.joincircle.app',
      serviceAccountJson: validServiceAccount,
    });

    await expect(verifier.verify('token-1', 'nonce-abc')).resolves.toBeUndefined();
    // Second call uses cached OAuth token (only 1 OAuth fetch total)
    await expect(verifier.verify('token-2', 'nonce-abc')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('accepts standard API requestHash binding as well', async () => {
    mockGoogleResponses({
      requestDetails: {
        requestPackageName: 'live.joincircle.app',
        requestHash: 'hash-xyz',
        timestampMillis: String(Date.now()),
      },
      appIntegrity: { appRecognitionVerdict: 'PLAY_RECOGNIZED', packageName: 'live.joincircle.app' },
      deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] },
    });

    const verifier = new PlayIntegrityVerifier({
      packageName: 'live.joincircle.app',
      serviceAccountJson: validServiceAccount,
    });
    await expect(verifier.verify('token-std', 'hash-xyz')).resolves.toBeUndefined();
  });

  it('throws on incomplete service account, OAuth failure, decode failure, or empty payload', async () => {
    const badVerifier = new PlayIntegrityVerifier({
      packageName: 'live.joincircle.app',
      serviceAccountJson: JSON.stringify({ client_email: '' }),
    });
    await expect(badVerifier.verify('t', 'n')).rejects.toThrow('service account JSON is incomplete');

    mockGoogleResponses(null, false, true);
    const v1 = new PlayIntegrityVerifier({ packageName: 'live.joincircle.app', serviceAccountJson: validServiceAccount });
    await expect(v1.verify('t', 'n')).rejects.toThrow('OAuth token exchange failed');

    mockGoogleResponses(null, true, false);
    const v2 = new PlayIntegrityVerifier({ packageName: 'live.joincircle.app', serviceAccountJson: validServiceAccount });
    await expect(v2.verify('t', 'n')).rejects.toThrow('decode failed');

    mockGoogleResponses(undefined, true, true);
    const v3 = new PlayIntegrityVerifier({ packageName: 'live.joincircle.app', serviceAccountJson: validServiceAccount });
    await expect(v3.verify('t', 'n')).rejects.toThrow('empty decoded payload');
  });

  it('throws on package, challenge, app recognition, app package, device integrity, or freshness failures', async () => {
    const base = {
      requestDetails: { requestPackageName: 'live.joincircle.app', nonce: 'n1', timestampMillis: String(Date.now()) },
      appIntegrity: { appRecognitionVerdict: 'PLAY_RECOGNIZED', packageName: 'live.joincircle.app' },
      deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] },
    };

    const cases: Array<[string, any]> = [
      ['package mismatch', { ...base, requestDetails: { ...base.requestDetails, requestPackageName: 'other.app' } }],
      ['challenge mismatch', { ...base, requestDetails: { ...base.requestDetails, nonce: 'wrong' } }],
      ['app not recognized', { ...base, appIntegrity: { ...base.appIntegrity, appRecognitionVerdict: 'UNRECOGNIZED_VERSION' } }],
      ['app package mismatch', { ...base, appIntegrity: { ...base.appIntegrity, packageName: 'other.app' } }],
      ['device integrity not met', { ...base, deviceIntegrity: { deviceRecognitionVerdict: [] } }],
      ['outside the freshness window', { ...base, requestDetails: { ...base.requestDetails, timestampMillis: String(Date.now() - 10 * 60 * 1000) } }],
    ];

    for (const [msg, payload] of cases) {
      mockGoogleResponses(payload);
      const verifier = new PlayIntegrityVerifier({ packageName: 'live.joincircle.app', serviceAccountJson: validServiceAccount });
      await expect(verifier.verify('t', 'n1')).rejects.toThrow(msg);
    }
  });
});
