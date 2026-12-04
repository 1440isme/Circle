import { parseHiddenItemIds } from '@circle/shared';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { getItem, setItem } from '../services/storage';

const pending = new Map<string, Promise<void>>();

async function readHiddenIds(key: string) {
  return parseHiddenItemIds(await getItem(key));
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
    const prior = pending.get(key) ?? Promise.resolve();
    const write = prior.catch(() => {}).then(async () => {
      const previous = await readHiddenIds(key);
      const next = Array.from(new Set([...previous, id]));
      await setItem(key, JSON.stringify(next));
      queryClient.setQueryData(['locally-hidden-items', key], next);
    });
    pending.set(key, write);
    return write.finally(() => {
      if (pending.get(key) === write) pending.delete(key);
    });
  }

  return { ids, hide };
}
