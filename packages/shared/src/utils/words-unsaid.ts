type Note = { id: string };
type ReactionItem = { emoji: string; count: number; userReacted?: boolean };
type NoteWithReactions = Note & { reactions?: ReactionItem[] };

export const ANONYMOUS_THEME_IDS = ['sunset', 'ocean', 'lavender', 'rose', 'mint'] as const;
export type AnonymousThemeId = (typeof ANONYMOUS_THEME_IDS)[number];

export function updateWordsUnsaidPages<T extends { pages: { items: Note[] }[] }>(
  data: T | undefined,
  change: { created: T['pages'][number]['items'][number] } | { removedId: string },
): T | undefined {
  if (!data) return data;

  if ('created' in change) {
    const [first, ...rest] = data.pages;
    if (!first || data.pages.some((page) => page.items.some((note) => note.id === change.created.id))) {
      return data;
    }
    return { ...data, pages: [{ ...first, items: [change.created, ...first.items] }, ...rest] };
  }

  return {
    ...data,
    pages: data.pages.map((page) => {
      const items = page.items.filter((note) => note.id !== change.removedId);
      return items.length === page.items.length ? page : { ...page, items };
    }),
  };
}

export function toggleWordsUnsaidReactionInPages<T extends { pages: { items: NoteWithReactions[] }[] }>(
  data: T | undefined,
  postId: string,
  emoji: string,
): T | undefined {
  if (!data) return data;

  return {
    ...data,
    pages: data.pages.map((page) => {
      if (!page.items.some((post) => post.id === postId)) return page;
      return {
        ...page,
        items: page.items.map((post) => {
          if (post.id !== postId) return post;
          const current = post.reactions ? [...post.reactions] : [];
          const idx = current.findIndex((r) => r.emoji === emoji);
          if (idx >= 0) {
            const existing = current[idx]!;
            const wasMe = Boolean(existing.userReacted);
            const nextCount = existing.count + (wasMe ? -1 : 1);
            if (nextCount <= 0) {
              current.splice(idx, 1);
            } else {
              current[idx] = { ...existing, count: nextCount, userReacted: !wasMe };
            }
          } else {
            current.push({ emoji, count: 1, userReacted: true });
          }
          return { ...post, reactions: current };
        }),
      };
    }),
  };
}
