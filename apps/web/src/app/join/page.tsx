'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

export default function JoinCircleQueryRedirectPage() {
  return (
    <Suspense fallback={null}>
      <JoinCircleQueryRedirect />
    </Suspense>
  );
}

function JoinCircleQueryRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get('code')?.trim();
    if (code) {
      router.replace(`/join/${encodeURIComponent(code)}`);
    } else {
      router.replace('/chat');
    }
  }, [router, searchParams]);

  return null;
}
