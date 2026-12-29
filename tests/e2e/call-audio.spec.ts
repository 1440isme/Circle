import { test, expect } from '@playwright/test';
import { openChat, callButton } from './workspace';

for (const video of [false]) {
  const label = video ? 'Video Call' : 'Voice Room';
  test(label + ' connects two members and creates one summary after both leave', async ({ page, browser }) => {
    const guest = await browser.newPage();
    try {
      for (const client of [page, guest]) {
        await client.addInitScript(() => {
          const peers: RTCPeerConnection[] = [];
          const Native = window.RTCPeerConnection;
          window.RTCPeerConnection = class extends Native {
            constructor(config?: RTCConfiguration) {
              super(config);
              peers.push(this);
            }
          };
          Object.assign(window, { audioPackets: async () => {
            let received = 0, sent = 0;
            for (const pc of peers) {
              if (pc.connectionState !== 'connected') continue;
              (await pc.getStats()).forEach(row => {
                if (row.kind !== 'audio') return;
                if (row.type === 'inbound-rtp') received += row.packetsReceived || 0;
                if (row.type === 'outbound-rtp') sent += row.packetsSent || 0;
              });
            }
            return { received, sent };
          }});
        });
      }
      const scenario = video ? 'video' : 'voice';
      await Promise.all([openChat(page, scenario), openChat(guest, scenario, 1)]);
      const pages = [page, guest];
      const rooms = pages.map(p => p.getByRole('dialog', { name: label }));
      const summaries = pages.map(p => p.getByText(video ? 'Cuộc gọi video kết thúc' : 'Cuộc gọi thoại kết thúc', { exact: true }));
      const counts = await Promise.all(summaries.map(s => s.count()));
      await callButton(page, video).click();
      await expect(rooms[0]).toBeVisible();
      const incoming = guest.getByTestId('accept-incoming-call-btn');
      const join = guest.getByRole('button', {name:'Tham gia cuộc gọi',exact:true});
      await expect(incoming.or(join).first()).toBeVisible({ timeout: 15000 });
      if (await incoming.isVisible()) await incoming.click();
      else await join.click();
      for (const room of rooms) {
        await expect(room.getByText('2 thành viên đang tham gia')).toBeVisible();
        if (video) await expect(room.locator('video').first()).toBeVisible();
      }
      for (const client of pages) {
        const measure = () => client.evaluate(() => (window as unknown as {
          audioPackets: () => Promise<{received:number;sent:number}>
        }).audioPackets());
        const initial = await measure();
        await expect.poll(async () => {
          const now = await measure();
          return Math.min(now.received - initial.received, now.sent - initial.sent);
        }, {timeout:15000}).toBeGreaterThan(5);
        console.log('RTP', JSON.stringify(await measure()));
      }
      await rooms[1].getByRole('button', { name: 'Rời phòng' }).click();
      await expect(rooms[1]).toBeHidden();
      await expect(rooms[0].getByText('1 thành viên đang tham gia')).toBeVisible();
      await rooms[0].getByRole('button', { name: 'Rời phòng' }).click();
      await expect(rooms[0]).toBeHidden();
      for (const [i, p] of pages.entries()) {
        await expect(summaries[i]).toHaveCount(counts[i] + 1);
        await expect(callButton(p, video)).toBeEnabled();
      }
    } finally {
      await guest.close();
    }
  });
}
