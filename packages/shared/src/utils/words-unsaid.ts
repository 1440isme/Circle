type Note = { id: string };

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
