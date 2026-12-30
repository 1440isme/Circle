export function hiddenMessagesStorageKey(channelId: string, accountId?: string) {
  return accountId ? `circle_hidden_messages_${accountId}_${channelId}` : `circle_hidden_messages_${channelId}`;
}

export function parseHiddenItemIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

type MediaHubItem = { messageId?: string | null; channelId?: string | null };

export function removeRecalledMedia<Media extends MediaHubItem, Link extends MediaHubItem, File extends MediaHubItem>(
  hub: { media: Media[]; links: Link[]; files: File[] },
  messageId?: string,
  channelId?: string,
) {
  const keep = (item: MediaHubItem) => (!messageId || item.messageId !== messageId)
    && (!channelId || item.channelId !== channelId);
  return {
    media: hub.media.filter(keep),
    links: hub.links.filter(keep),
    files: hub.files.filter(keep),
  };
}

export function markMessageRecalled<Message extends { id: string }>(
  message: Message,
  targetId: string,
  deletedAt: string,
): Message {
  if (message.id !== targetId) return message;
  return {
    ...message,
    deletedAt,
    content: null,
    previousContent: null,
    fileUrl: null,
    fileName: null,
    fileSize: null,
    audioDuration: null,
  };
}

export function upsertOptimisticChatMessage<
  Message extends { id: string; tempId?: string; status?: string },
  Page extends { messages: Message[]; nextCursor?: string | null; hasMore?: boolean },
>(
  oldData: { pageParams: unknown[]; pages: Page[] } | undefined,
  optimisticMessage: Message,
  tempId: string,
  dedupe?: (messages: Message[]) => Message[],
): { pageParams: unknown[]; pages: Page[] } {
  if (!oldData || oldData.pages.length === 0) {
    return {
      pageParams: [null],
      pages: [{ messages: [optimisticMessage], nextCursor: null, hasMore: false } as Page],
    };
  }
  const alreadyExists = oldData.pages.some((page) =>
    page.messages.some((m) => m.tempId === tempId || m.id === tempId),
  );
  if (alreadyExists) {
    return {
      ...oldData,
      pages: oldData.pages.map((page) => ({
        ...page,
        messages: page.messages.map((m) =>
          m.tempId === tempId || m.id === tempId ? { ...m, status: 'SENDING' } : m,
        ),
      })),
    };
  }
  const updatedPages = [...oldData.pages];
  const firstPage = updatedPages[0]!;
  const combined = [...firstPage.messages, optimisticMessage];
  updatedPages[0] = {
    ...firstPage,
    messages: dedupe ? dedupe(combined) : combined,
  } as Page;
  return { ...oldData, pages: updatedPages };
}
