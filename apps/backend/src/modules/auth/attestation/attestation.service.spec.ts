import { AttestationService } from './attestation.service';

/**
 * Issue #251 / PR #260 review: the mobile Turnstile exemption must rest
 * on a server-verified attestation, never on the self-declared
 * platform header. These tests pin the fail-closed behaviour of the
 * orchestration layer (nonce lifecycle + configuration gates). The
 * platform verifiers themselves are exercised with mocked upstreams
 * in their own suites.
 */
describe('AttestationService', () => {
  let redis: any;
  let prisma: any;
  let config: any;
  let service: AttestationService;
  let nonceStore: Map<string, string>;

  beforeEach(() => {
    nonceStore = new Map();
    redis = {
      set: jest.fn((key: string, value: string) => {
        nonceStore.set(key, value);
        return Promise.resolve();
      }),
      // Simulates the Lua GET+DEL consume script.
      eval: jest.fn((_script: string, keys: string[]) => {
        const key = keys[0]!;
        if (!nonceStore.has(key)) return Promise.resolve(0);
        nonceStore.delete(key);
        return Promise.resolve(1);
      }),
    };
    prisma = {
      appAttestKey: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn(),
        update: jest.fn(),
      },
    };
    config = { get: jest.fn().mockReturnValue(undefined) };
    service = new AttestationService(prisma, redis, config);
  });

  it('issues a challenge and stores it as a single-use nonce', async () => {
    const { nonce } = await service.issueChallenge();
    expect(nonce).toBeTruthy();
    expect(redis.set).toHaveBeenCalledWith(`attest:nonce:${nonce}`, '1', 300);
  });

  it('rejects a request without a token even on the mobile platform', async () => {
    const { nonce } = await service.issueChallenge();
    await expect(
      service.verifyMobileAttestation({ platform: 'mobile', nonce, kind: 'play-integrity' }),
    ).resolves.toBe(false);
  });

  it('rejects an unknown or replayed nonce', async () => {
    await expect(
      service.verifyMobileAttestation({
        platform: 'mobile',
        token: 'some-token',
        nonce: 'never-issued',
        kind: 'play-integrity',
      }),
    ).resolves.toBe(false);
  });

  it('consumes the nonce on the first attempt so a replay cannot pass', async () => {
    const { nonce } = await service.issueChallenge();
    const input = {
      platform: 'mobile',
      token: 'some-token',
      nonce,
      kind: 'play-integrity',
    };
    // First attempt consumes the nonce (and then fails closed because
    // Play Integrity is not configured in this test).
    await expect(service.verifyMobileAttestation(input)).resolves.toBe(false);
    expect(nonceStore.has(`attest:nonce:${nonce}`)).toBe(false);
    // Replay with the same nonce is rejected at the nonce gate.
    await expect(service.verifyMobileAttestation(input)).resolves.toBe(false);
    expect(redis.eval).toHaveBeenCalledTimes(2);
  });

  it('fails closed when the platform verifier is not configured', async () => {
    const { nonce } = await service.issueChallenge();
    await expect(
      service.verifyMobileAttestation({
        platform: 'mobile',
        token: 'some-token',
        nonce,
        kind: 'play-integrity',
      }),
    ).resolves.toBe(false);
  });

  it('fails closed for an App Attest assertion whose key was never registered', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'APP_ATTEST_APP_ID'
        ? 'TEAMID.app.circle'
        : key === 'APP_ATTEST_ROOT_CA_PEM_B64'
          ? Buffer.from('-----BEGIN CERTIFICATE-----\n-----END CERTIFICATE-----').toString('base64')
          : undefined,
    );
    const { nonce } = await service.issueChallenge();
    await expect(
      service.verifyMobileAttestation({
        platform: 'mobile',
        token: Buffer.from('assertion-bytes').toString('base64'),
        nonce,
        keyId: 'unknown-key',
        kind: 'assertion',
      }),
    ).resolves.toBe(false);
    expect(prisma.appAttestKey.findUnique).toHaveBeenCalledWith({
      where: { keyId: 'unknown-key' },
    });
  });

  it('rejects non-mobile platforms outright', async () => {
    const { nonce } = await service.issueChallenge();
    await expect(
      service.verifyMobileAttestation({
        platform: 'web',
        token: 'some-token',
        nonce,
        kind: 'play-integrity',
      }),
    ).resolves.toBe(false);
  });
});
