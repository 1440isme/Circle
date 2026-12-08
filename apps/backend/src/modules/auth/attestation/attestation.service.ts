import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../../database/prisma.service';
import { RedisService } from '../../../database/redis.service';
import { verifyAssertion, verifyAttestationObject } from './app-attest.verifier';
import { PlayIntegrityVerifier } from './play-integrity.verifier';

/**
 * Mobile app attestation (issue #251, PR #260 review fix).
 *
 * The `x-client-platform: mobile` header alone is a client claim and
 * proves nothing — after Hạnh's P1 review it no longer exempts a
 * request from Turnstile. The exemption now requires a server-verified
 * platform proof bound to a single-use challenge issued here:
 *
 * - Android: Play Integrity token, decoded and judged by Google.
 * - iOS: App Attest assertion (or the one-time attestation object that
 *   registers the device key), verified locally against Apple's root.
 *
 * Verification fails closed: an unconfigured platform, a replayed or
 * unknown nonce, or any failed platform check returns `false`.
 */

export interface MobileAttestationInput {
  platform?: string;
  token?: string;
  nonce?: string;
  keyId?: string;
  kind?: string;
}

const NONCE_TTL_SECONDS = 300;
const CONSUME_NONCE_SCRIPT = `
local value = redis.call('GET', KEYS[1])
if not value then return 0 end
redis.call('DEL', KEYS[1])
return 1`;

@Injectable()
export class AttestationService {
  private readonly logger = new Logger(AttestationService.name);
  private playIntegrity: PlayIntegrityVerifier | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
  ) {}

  async issueChallenge(): Promise<{ nonce: string }> {
    const nonce = randomBytes(32).toString('base64url');
    await this.redis.set(`attest:nonce:${nonce}`, '1', NONCE_TTL_SECONDS);
    return { nonce };
  }

  private async consumeNonce(nonce: string): Promise<boolean> {
    const consumed = await this.redis.eval(CONSUME_NONCE_SCRIPT, [`attest:nonce:${nonce}`], []);
    return Number(consumed) === 1;
  }

  private getPlayIntegrity(): PlayIntegrityVerifier | null {
    const packageName = this.configService.get<string>('PLAY_INTEGRITY_PACKAGE_NAME');
    const serviceAccountJson = this.configService.get<string>('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON');
    if (!packageName || !serviceAccountJson) return null;
    if (!this.playIntegrity) {
      this.playIntegrity = new PlayIntegrityVerifier({ packageName, serviceAccountJson });
    }
    return this.playIntegrity;
  }

  private getAppAttestConfig(): { appId: string; rootCaPem: string } | null {
    const appId = this.configService.get<string>('APP_ATTEST_APP_ID');
    const rootCaB64 = this.configService.get<string>('APP_ATTEST_ROOT_CA_PEM_B64');
    if (!appId || !rootCaB64) return null;
    return { appId, rootCaPem: Buffer.from(rootCaB64, 'base64').toString('utf8') };
  }

  /**
   * Verifies a mobile attestation for an auth request. The challenge is
   * consumed first, whatever the outcome, so a proof can never be
   * probed or replayed twice.
   */
  async verifyMobileAttestation(input: MobileAttestationInput): Promise<boolean> {
    try {
      if (input.platform !== 'mobile' || !input.token || !input.nonce) {
        return false;
      }
      const nonceValid = await this.consumeNonce(input.nonce);
      if (!nonceValid) {
        return false;
      }

      // The native client marks its platform in the token kind:
      // 'play-integrity' for Android, 'attestation' / 'assertion' for iOS.
      if (input.kind === 'play-integrity') {
        const verifier = this.getPlayIntegrity();
        if (!verifier) return false;
        await verifier.verify(input.token, input.nonce);
        return true;
      }

      if (input.kind === 'attestation' || input.kind === 'assertion') {
        const config = this.getAppAttestConfig();
        if (!config || !input.keyId) return false;
        const token = Buffer.from(input.token, 'base64');

        if (input.kind === 'attestation') {
          const verified = verifyAttestationObject({
            attestationObject: token,
            nonce: input.nonce,
            keyId: input.keyId,
            appId: config.appId,
            rootCaPem: config.rootCaPem,
          });
          await this.prisma.appAttestKey.upsert({
            where: { keyId: input.keyId },
            create: {
              keyId: input.keyId,
              publicKeySpki: verified.publicKeySpkiBase64,
              signCount: verified.signCount,
            },
            update: {
              publicKeySpki: verified.publicKeySpkiBase64,
              signCount: verified.signCount,
              lastUsedAt: new Date(),
            },
          });
          return true;
        }

        const key = await this.prisma.appAttestKey.findUnique({
          where: { keyId: input.keyId },
        });
        if (!key) return false;
        const verified = verifyAssertion({
          assertion: token,
          nonce: input.nonce,
          appId: config.appId,
          publicKeySpkiBase64: key.publicKeySpki,
          storedSignCount: key.signCount,
        });
        // Advance the counter with a conditional atomic update: two valid
        // assertions processed in parallel both pass the read-time check
        // above, so the write itself must refuse to move the counter
        // backwards. If a higher counter already landed, this assertion is
        // stale and is rejected.
        const advanced = await this.prisma.appAttestKey.updateMany({
          where: { keyId: input.keyId, signCount: { lt: verified.signCount } },
          data: { signCount: verified.signCount, lastUsedAt: new Date() },
        });
        if (advanced.count !== 1) return false;
        return true;
      }

      return false;
    } catch (error) {
      this.logger.warn(
        `Mobile attestation rejected: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return false;
    }
  }
}
