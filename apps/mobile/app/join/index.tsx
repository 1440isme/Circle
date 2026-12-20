import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { extractInviteCode } from '@circle/shared';

export default function JoinCircleQueryRedirectScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();

  useEffect(() => {
    const rawCode = typeof params?.code === 'string' ? extractInviteCode(params.code) : '';
    if (rawCode) {
      router.replace(`/join/${encodeURIComponent(rawCode)}` as any);
    } else {
      router.replace('/(tabs)' as any);
    }
  }, [params?.code, router]);

  return null;
}
