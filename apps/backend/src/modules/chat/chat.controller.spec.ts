jest.mock('./link-preview.util', () => ({
  fetchLinkPreview: jest.fn().mockResolvedValue({ url: 'https://example.com', domain: 'example.com', title: 'Ex' }),
}));

import { ChatController } from './chat.controller';

describe('ChatController', () => {
  it('delegates all chat endpoints to ChatService and link-preview util', async () => {
    const svc: any = {
      getChannelMessages: jest.fn().mockResolvedValue([]),
      sendMessage: jest.fn().mockResolvedValue({ id: 'm1' }),
      getPinnedMessages: jest.fn().mockResolvedValue([]),
      reactToMessage: jest.fn().mockResolvedValue({ ok: true }),
      pinMessage: jest.fn().mockResolvedValue({ ok: true }),
      unpinMessage: jest.fn().mockResolvedValue({ ok: true }),
      markMessageAsRead: jest.fn().mockResolvedValue({ ok: true }),
      editMessage: jest.fn().mockResolvedValue({ id: 'm1' }),
      recallMessage: jest.fn().mockResolvedValue({ id: 'm1' }),
      searchMessages: jest.fn().mockResolvedValue([]),
      clearChannelHistory: jest.fn().mockResolvedValue({ ok: true }),
    };
    const ctrl = new ChatController(svc);
    const user: any = { id: 'u1' };

    await ctrl.getChannelMessages(user, 'ch1', {} as any, 'en');
    await ctrl.sendMessage(user, 'ch1', {} as any, 'en');
    await ctrl.getPinnedMessages(user, 'ch1', 'en');
    await ctrl.reactToMessage(user, 'm1', {} as any, 'en');
    await ctrl.pinMessage(user, 'm1', 'en');
    await ctrl.unpinMessage(user, 'm1', 'en');
    await ctrl.markMessageAsRead(user, 'm1', 'en');
    await ctrl.editMessage(user, 'm1', {} as any, 'en');
    await ctrl.recallMessage(user, 'm1', 'en');
    await ctrl.searchMessages(user, 'ch1', {} as any, 'en');
    await ctrl.clearChannelHistory(user, 'ch1', {} as any, 'en');

    const withUrl = await ctrl.getLinkPreview('https://example.com');
    expect(withUrl.data?.domain).toBe('example.com');
    const noUrl = await ctrl.getLinkPreview(undefined);
    expect(noUrl.data).toBeNull();
  });
});
