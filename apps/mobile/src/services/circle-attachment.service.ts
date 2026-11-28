import { useQuery, useQueryClient } from '@tanstack/react-query';
import { parseCircleAttachment } from '@circle/shared';
import { useAuthStore } from '../stores/auth.store';
import { mobileApiRequest } from './api';

export function useCircleAttachment(fileUrl?: string | null, circleId?: string) {
  const userId = useAuthStore((state) => state.user?.id);
  const reference = parseCircleAttachment(fileUrl);
  const momentPath = fileUrl?.startsWith('/api/v1/storage/private-media/moments/') && circleId
    ? `/storage/moment-delivery/${circleId}` : undefined;
  const privateAttachment = Boolean(reference || momentPath);
  const queryClient = useQueryClient();
  const options = {
    queryKey: ['circle-attachment', userId, reference?.apiPath, momentPath, momentPath ? fileUrl : undefined],
    queryFn: async () => (await mobileApiRequest<{ url: string }>(
      momentPath ?? reference!.apiPath,
      momentPath ? { method: 'POST', body: JSON.stringify({ photoUrl: fileUrl }) } : undefined,
    )).data.url,
    staleTime: 120000,
    gcTime: 240000,
    retry: false,
  };
  const query = useQuery({ ...options, enabled: Boolean(privateAttachment && userId) });

  return {
    privateAttachment,
    url: privateAttachment ? (query.isError ? undefined : query.data) : fileUrl || undefined,
    error: Boolean(privateAttachment && query.isError),
    resolve: async () => privateAttachment && userId ? queryClient.fetchQuery(options) : fileUrl || undefined,
  };
}
