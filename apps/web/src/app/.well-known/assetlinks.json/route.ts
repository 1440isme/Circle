import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Serves Android App Links Digital Asset Links file using runtime environment variables.
 * Set ANDROID_SHA256_CERT_FINGERPRINTS (comma-separated) and optionally
 * ANDROID_PACKAGE_NAME in production web environment.
 */
export async function GET() {
  const packageName = (process.env.ANDROID_PACKAGE_NAME || 'com.circle.mobile').trim();
  const rawFingerprints = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS || '').trim();
  const fingerprints = rawFingerprints
    .split(',')
    .map((fp) => fp.trim())
    .filter(Boolean);

  const payload =
    packageName && fingerprints.length > 0
      ? [
          {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: {
              namespace: 'android_app',
              package_name: packageName,
              sha256_cert_fingerprints: fingerprints,
            },
          },
        ]
      : [];

  return NextResponse.json(payload, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
