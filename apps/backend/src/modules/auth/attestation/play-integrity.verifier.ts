import { createSign } from 'node:crypto';

/**
 * Google Play Integrity verification (issue #251, PR #260 review fix).
 *
 * The integrity token the Android app obtains is a JWE that only
 * Google's servers can decode: the backend exchanges a service-account
 * JWT for an OAuth access token, calls
 * `playintegrity.googleapis.com/v1/{package}:decodeIntegrityToken`,
 * and then applies the verdict checks locally (package, challenge
 * binding, app recognition, device integrity, freshness). Nothing the
 * client sends is trusted until Google's decoded payload passes.
 */

export interface PlayIntegrityConfig {
  packageName: string;
  serviceAccountJson: string;
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

interface DecodedTokenPayload {
  requestDetails?: {
    requestPackageName?: string;
    nonce?: string;
    requestHash?: string;
    timestampMillis?: string;
  };
  appIntegrity?: {
    appRecognitionVerdict?: string;
    packageName?: string;
  };
  deviceIntegrity?: {
    deviceRecognitionVerdict?: string[];
  };
}

function base64Url(input: Buffer | string): string {
  return __stripEdgeChars(Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_'), '=');
}

export class PlayIntegrityVerifier {
  private cachedAccessToken: { token: string; expiresAt: number } | null = null;

  constructor(private readonly config: PlayIntegrityConfig) {}

  private async getAccessToken(): Promise<string> {
    if (this.cachedAccessToken && this.cachedAccessToken.expiresAt > Date.now() + 30_000) {
      return this.cachedAccessToken.token;
    }
    const account = JSON.parse(this.config.serviceAccountJson) as ServiceAccount;
    if (!account.client_email || !account.private_key) {
      throw new Error('Play Integrity: service account JSON is incomplete');
    }
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64Url(
      JSON.stringify({
        iss: account.client_email,
        scope: 'https://www.googleapis.com/auth/playintegrity',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    );
    const signer = createSign('RSA-SHA256');
    signer.update(`${header}.${claims}`);
    const signature = base64Url(signer.sign(account.private_key));
    const assertion = `${header}.${claims}.${signature}`;

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!response.ok) {
      throw new Error(`Play Integrity: OAuth token exchange failed (${response.status})`);
    }
    const data = (await response.json()) as { access_token: string; expires_in: number };
    this.cachedAccessToken = {
      token: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
    return data.access_token;
  }

  /** Throws on any failed check; resolves when the token is genuine. */
  async verify(integrityToken: string, expectedNonce: string): Promise<void> {
    const accessToken = await this.getAccessToken();
    const response = await fetch(
      `https://playintegrity.googleapis.com/v1/${this.config.packageName}:decodeIntegrityToken`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ integrity_token: integrityToken }),
      },
    );
    if (!response.ok) {
      throw new Error(`Play Integrity: decode failed (${response.status})`);
    }
    const decoded = (await response.json()) as { tokenPayloadExternal?: DecodedTokenPayload };
    const payload = decoded.tokenPayloadExternal;
    if (!payload) throw new Error('Play Integrity: empty decoded payload');

    const { requestDetails, appIntegrity, deviceIntegrity } = payload;
    if (requestDetails?.requestPackageName !== this.config.packageName) {
      throw new Error('Play Integrity: package mismatch');
    }
    // The classic API returns `nonce`; the standard API binds our
    // challenge as `requestHash`. Accept exactly the field Google set,
    // but it must equal the server-issued challenge either way.
    const boundChallenge = requestDetails?.nonce ?? requestDetails?.requestHash;
    if (boundChallenge !== expectedNonce) {
      throw new Error('Play Integrity: challenge mismatch');
    }
    if (appIntegrity?.appRecognitionVerdict !== 'PLAY_RECOGNIZED') {
      throw new Error('Play Integrity: app not recognized');
    }
    if (appIntegrity?.packageName !== this.config.packageName) {
      throw new Error('Play Integrity: app package mismatch');
    }
    if (!deviceIntegrity?.deviceRecognitionVerdict?.includes('MEETS_DEVICE_INTEGRITY')) {
      throw new Error('Play Integrity: device integrity not met');
    }
    const timestamp = Number(requestDetails?.timestampMillis ?? 0);
    if (!timestamp || Math.abs(Date.now() - timestamp) > 5 * 60 * 1000) {
      throw new Error('Play Integrity: token outside the freshness window');
    }
  }
}

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
