import { test, expect } from '@playwright/test';
import { openChat, callButton } from './workspace';

const relayIsConfigured = Boolean(process.env.TURN_SERVER_URL);

test('A call works when the network allows only the TURN relay', async ({ browser }) => {
  test.skip(!relayIsConfigured, 'TURN_SERVER_URL is not set for this run');
  const context = await browser.newContext();
  // A strict NAT leaves only relayed routes. This is the same condition, without the network.
  await context.addInitScript(() => {
    const Native = window.RTCPeerConnection;
    const opened: RTCPeerConnection[] = [];
    Object.assign(window, { opened });
    window.RTCPeerConnection = class extends Native {
      constructor(config?: RTCConfiguration) {
        super({ ...config, iceTransportPolicy: 'relay' });
        opened.push(this);
      }
    };
  });
  const guestContext = await browser.newContext();
  try {
    const [page, guest] = await Promise.all([context.newPage(), guestContext.newPage()]);
    await Promise.all([openChat(page, 'relay'), openChat(guest, 'relay', 1)]);
    await callButton(page, true).click();
    const ringing = guest.getByTestId('accept-incoming-call-btn');
    const join = guest.getByRole('button', { name: 'Tham gia cuộc gọi', exact: true });
    await expect(ringing.or(join).first()).toBeVisible({ timeout: 15000 });
    if (await ringing.isVisible()) await ringing.click();
    else await join.click();

    const route = () =>
      page.evaluate(async () => {
        const { opened } = window as unknown as { opened: RTCPeerConnection[] };
        const connection = opened.find(({ connectionState }) => connectionState === 'connected');
        if (!connection) return null;
        const rows = [...(await connection.getStats()).values()];
        const id = rows.find(({ type }) => type === 'transport')?.selectedCandidatePairId;
        const pair = rows.find((row) => row.id === id);
        const received = rows.filter(({ type }) => type === 'inbound-rtp').every((row) => row.packetsReceived > 0);
        return received ? rows.find((row) => row.id === pair?.localCandidateId)?.candidateType : null;
      });
    await expect.poll(route, { timeout: 20000 }).toBe('relay');

    for (const member of [page, guest]) {
      await member.getByRole('dialog', { name: 'Video Call' }).getByRole('button', { name: 'Rời phòng' }).click();
    }
  } finally {
    await Promise.all([context.close(), guestContext.close()]);
  }
});
