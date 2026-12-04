import { parseHiddenItemIds } from '@circle/shared';
import { useQueries, useQueryClient } from '@tanstack/react-query';

function readHiddenIds(key: string) {
  return typeof window === 'undefined' ? [] : parseHiddenItemIds(localStorage.getItem(key));
}

export { hiddenMessagesStorageKey } from '@circle/shared';

export function useLocallyHiddenItems(keys: readonly string[]) {
  const queryClient = useQueryClient();
  const ids = useQueries({
    queries: Array.from(new Set(keys), (key) => ({
      queryKey: ['locally-hidden-items', key],
      queryFn: () => readHiddenIds(key),
      staleTime: Infinity,
    })),
    combine: (queries) => Array.from(new Set(queries.flatMap((query) => query.data ?? []))),
  });

  function hide(key: string, id: string) {
    const next = Array.from(new Set([...readHiddenIds(key), id]));
    localStorage.setItem(key, JSON.stringify(next));
    queryClient.setQueryData(['locally-hidden-items', key], next);
  }

  return { ids, hide };
}
