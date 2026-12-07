import { useQuery, useQueryClient } from '@tanstack/react-query';
import { parseCircleAttachment } from '@circle/shared';
import { apiRequest } from '../lib/api';

export type AttachmentVariant = 'thumb' | 'grid' | 'full';

interface BatchEntry {
  fileUrl: string;
  fallbackPath: string;
  fallbackBody?: string;
  resolve: (url: string) => void;
  reject: (err: unknown) => void;
}

const BATCH_DELAY_MS = 16;
const MAX_BATCH_SIZE = 50;

const pendingBatches = new Map<string, BatchEntry[]>();
const batchTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function resolveIndividually(entry: BatchEntry): Promise<string> {
  const res = await apiRequest<{ url: string }>(
    entry.fallbackPath,
    entry.fallbackBody ? { method: 'POST', body: entry.fallbackBody } : undefined,
  );
  return res.data.url;
}

async function flushBatch(batchKey: string, variant?: AttachmentVariant) {
  const entries = pendingBatches.get(batchKey);
  pendingBatches.delete(batchKey);
  const timer = batchTimers.get(batchKey);
  if (timer) {
    clearTimeout(timer);
    batchTimers.delete(batchKey);
  }
  if (!entries || entries.length === 0) return;

  const uniqueUrls = Array.from(new Set(entries.map((e) => e.fileUrl)));

  try {
    const res = await apiRequest<{ resolved: Record<string, string> }>('/storage/resolve-batch', {
      method: 'POST',
      body: JSON.stringify(variant ? { urls: uniqueUrls, variant } : { urls: uniqueUrls }),
    });
    const resolvedMap = res.data?.resolved ?? {};

    await Promise.all(
      entries.map(async (entry) => {
        const batchedUrl = resolvedMap[entry.fileUrl];
        if (batchedUrl) {
          entry.resolve(batchedUrl);
          return;
        }
        try {
          entry.resolve(await resolveIndividually(entry));
        } catch (err) {
          entry.reject(err);
        }
      }),
    );
  } catch {
    // Fallback to individual resolution when batch endpoint is unavailable or fails
    await Promise.all(
      entries.map(async (entry) => {
        try {
          entry.resolve(await resolveIndividually(entry));
        } catch (err) {
          entry.reject(err);
        }
      }),
    );
  }
}

function enqueueBatchResolution(
  fileUrl: string,
  fallbackPath: string,
  fallbackBody?: string,
  variant?: AttachmentVariant,
): Promise<string> {
  const batchKey = variant ?? 'default';

  return new Promise<string>((resolve, reject) => {
    const list = pendingBatches.get(batchKey) ?? [];
    list.push({ fileUrl, fallbackPath, fallbackBody, resolve, reject });
    pendingBatches.set(batchKey, list);

    if (list.length >= MAX_BATCH_SIZE) {
      void flushBatch(batchKey, variant);
      return;
    }

    if (!batchTimers.has(batchKey)) {
      batchTimers.set(
        batchKey,
        setTimeout(() => {
          void flushBatch(batchKey, variant);
        }, BATCH_DELAY_MS),
      );
    }
  });
}

export function useCircleAttachment(
  fileUrl?: string | null,
  userId?: string,
  circleId?: string,
  variant?: AttachmentVariant,
) {
  const reference = parseCircleAttachment(fileUrl);
  const momentPath = fileUrl?.startsWith('/api/v1/storage/private-media/moments/') && circleId
    ? `/storage/moment-delivery/${circleId}` : undefined;
  const privateAttachment = Boolean(reference || momentPath);
  const queryClient = useQueryClient();
  const options = {
    queryKey: [
      'circle-attachment',
      userId,
      reference?.apiPath,
      momentPath,
      momentPath ? fileUrl : undefined,
      variant,
    ],
    queryFn: async () => {
      const fallbackPath = momentPath ?? reference!.apiPath;
      const fallbackBody = momentPath ? JSON.stringify({ photoUrl: fileUrl }) : undefined;
      if (fileUrl) {
        return enqueueBatchResolution(fileUrl, fallbackPath, fallbackBody, variant);
      }
      return (
        await apiRequest<{ url: string }>(
          fallbackPath,
          fallbackBody ? { method: 'POST', body: fallbackBody } : undefined,
        )
      ).data.url;
    },
    staleTime: 120000,
    gcTime: 240000,
    retry: false,
  };
  const query = useQuery({ ...options, enabled: Boolean(privateAttachment && userId) });

  return {
    privateAttachment,
    url: privateAttachment ? (query.isError ? undefined : query.data) : fileUrl || undefined,
    error: Boolean(privateAttachment && query.isError),
    resolve: async () => (privateAttachment && userId ? queryClient.fetchQuery(options) : fileUrl || undefined),
  };
}
