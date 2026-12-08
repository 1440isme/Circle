import { createHash, generateKeyPairSync, sign as cryptoSign } from 'crypto';
import { AttestationService } from './attestation.service';

/** Minimal CBOR encoder for a { text: bytes } map — enough to build assertions. */
function encodeCborByteMap(entries: [string, Buffer][]): Buffer {
  const parts: Buffer[] = [Buffer.from([0xa0 + entries.length])];
  for (const [key, value] of entries) {
    const keyBytes = Buffer.from(key, 'utf8');
    parts.push(Buffer.from([0x60 + keyBytes.length]), keyBytes);
    if (value.length < 24) parts.push(Buffer.from([0x40 + value.length]));
    else if (value.length < 256) parts.push(Buffer.from([0x58, value.length]));
    else parts.push(Buffer.from([0x59, value.length >> 8, value.length & 0xff]));
    parts.push(value);
  }
  return Buffer.concat(parts);
}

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
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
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

  describe('App Attest assertion sign counter (PR #260 re-review)', () => {
    const appId = 'TEAMID.app.circle';
    let liveRecord: { keyId: string; publicKeySpki: string; signCount: number };
    let privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'];

    function buildAssertion(nonce: string, signCount: number): string {
      const rpIdHash = createHash('sha256').update(appId).digest();
      const counter = Buffer.alloc(4);
      counter.writeUInt32BE(signCount, 0);
      const authData = Buffer.concat([rpIdHash, Buffer.from([0]), counter]);
      const clientDataHash = createHash('sha256').update(nonce).digest();
      const signature = cryptoSign(
        'sha256',
        Buffer.concat([authData, clientDataHash]),
        { key: privateKey, dsaEncoding: 'der' },
      );
      return encodeCborByteMap([
        ['signature', signature],
        ['authenticatorData', authData],
      ]).toString('base64');
    }

    beforeEach(() => {
      const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
      privateKey = pair.privateKey;
      const spki = pair.publicKey
        .export({ format: 'der', type: 'spki' })
        .toString('base64');
      liveRecord = { keyId: 'device-key-1', publicKeySpki: spki, signCount: 0 };
      // findUnique returns a STALE snapshot (counter 0) on every call,
      // simulating two requests that both read before either writes.
      prisma.appAttestKey.findUnique.mockResolvedValue({ ...liveRecord });
      // updateMany applies its lt condition against the LIVE record.
      prisma.appAttestKey.updateMany.mockImplementation(
        ({ where, data }: any) => {
          if (liveRecord.signCount < where.signCount.lt) {
            liveRecord.signCount = data.signCount;
            return Promise.resolve({ count: 1 });
          }
          return Promise.resolve({ count: 0 });
        },
      );
      config.get.mockImplementation((key: string) =>
        key === 'APP_ATTEST_APP_ID'
          ? appId
          : key === 'APP_ATTEST_ROOT_CA_PEM_B64'
            ? Buffer.from('unused-for-assertions').toString('base64')
            : undefined,
      );
    });

    it('never lets the stored counter move backwards when two valid assertions race', async () => {
      const { nonce: nonceHigh } = await service.issueChallenge();
      const { nonce: nonceLow } = await service.issueChallenge();
      const high = {
        platform: 'mobile',
        token: buildAssertion(nonceHigh, 2),
        nonce: nonceHigh,
        keyId: 'device-key-1',
        kind: 'assertion',
      };
      const low = {
        platform: 'mobile',
        token: buildAssertion(nonceLow, 1),
        nonce: nonceLow,
        keyId: 'device-key-1',
        kind: 'assertion',
      };
      // The higher counter lands first; the lower one, although validly
      // signed and verified against the stale snapshot, must be rejected
      // by the conditional update instead of regressing the counter.
      await expect(service.verifyMobileAttestation(high)).resolves.toBe(true);
      await expect(service.verifyMobileAttestation(low)).resolves.toBe(false);
      expect(liveRecord.signCount).toBe(2);
      expect(prisma.appAttestKey.updateMany).toHaveBeenCalledWith({
        where: { keyId: 'device-key-1', signCount: { lt: 1 } },
        data: { signCount: 1, lastUsedAt: expect.any(Date) },
      });
    });

    it('accepts strictly increasing counters in order', async () => {
      const { nonce: nonce1 } = await service.issueChallenge();
      const { nonce: nonce2 } = await service.issueChallenge();
      prisma.appAttestKey.findUnique.mockImplementation(() =>
        Promise.resolve({ ...liveRecord }),
      );
      await expect(
        service.verifyMobileAttestation({
          platform: 'mobile',
          token: buildAssertion(nonce1, 1),
          nonce: nonce1,
          keyId: 'device-key-1',
          kind: 'assertion',
        }),
      ).resolves.toBe(true);
      await expect(
        service.verifyMobileAttestation({
          platform: 'mobile',
          token: buildAssertion(nonce2, 2),
          nonce: nonce2,
          keyId: 'device-key-1',
          kind: 'assertion',
        }),
      ).resolves.toBe(true);
      expect(liveRecord.signCount).toBe(2);
    });
  });
});
