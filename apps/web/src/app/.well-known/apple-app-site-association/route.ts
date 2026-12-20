import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Serves Apple Universal Links association file using runtime environment variables.
 * Set APPLE_TEAM_ID and optionally IOS_BUNDLE_ID in production web environment.
 */
export async function GET() {
  const teamId = (process.env.APPLE_TEAM_ID || '').trim();
  const bundleId = (process.env.IOS_BUNDLE_ID || 'com.circle.mobile').trim();

  const details =
    teamId && bundleId
      ? [
          {
            appIDs: [`${teamId}.${bundleId}`],
            components: [
              { '/': '/join/*' },
              { '/': '/join' },
            ],
          },
        ]
      : [];

  return NextResponse.json(
    {
      applinks: {
        details,
      },
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
    },
  );
}
