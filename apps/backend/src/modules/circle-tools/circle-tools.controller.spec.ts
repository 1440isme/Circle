import { BadRequestException, HttpStatus } from '@nestjs/common';
import { CircleToolsController } from './circle-tools.controller';

describe(CircleToolsController.name, () => {
  let controller: CircleToolsController;
  let toolsService: Record<string, jest.Mock>;

  beforeEach(() => {
    toolsService = new Proxy(
      {} as Record<string, jest.Mock>,
      {
        get(target, prop: string) {
          if (!target[prop]) {
            target[prop] = jest.fn().mockResolvedValue({ ok: prop });
          }
          return target[prop];
        },
      },
    );
    controller = new CircleToolsController(toolsService as any);
  });

  describe('getMediaHub', () => {
    it('fetches legacy media hub when tab is omitted', async () => {
      const res = await controller.getMediaHub('c1', 'u1', {});
      expect(res.statusCode).toBe(HttpStatus.OK);
      expect(toolsService.getMediaHub).toHaveBeenCalledWith('c1', 'u1');
    });

    it('fetches paginated media hub with valid query and cursor', async () => {
      const cursor = Buffer.from(
        JSON.stringify({ sentAt: Date.UTC(2026, 11, 1), id: 'msg-1', linkIndex: 0 }),
      ).toString('base64url');
      const res = await controller.getMediaHub('c1', 'u1', {
        tab: 'files',
        q: 'report',
        senderId: 'u2',
        from: '2026-12-01',
        to: '2026-12-11',
        fileType: 'PDF',
        cursor,
      });
      expect(res.success).toBe(true);
      expect(toolsService.getMediaHub).toHaveBeenCalledWith(
        'c1',
        'u1',
        { tab: 'files', q: 'report', senderId: 'u2', from: '2026-12-01', to: '2026-12-11', fileType: 'PDF' },
        { sentAt: Date.UTC(2026, 11, 1), id: 'msg-1', linkIndex: 0 },
      );
    });

    it('rejects invalid tab, non-string/overlong params, invalid dates, reversed dates, invalid fileType, and bad cursors', async () => {
      await expect(controller.getMediaHub('c1', 'u1', { tab: 123 })).rejects.toThrow(BadRequestException);
      await expect(controller.getMediaHub('c1', 'u1', { tab: 'bad' })).rejects.toThrow(BadRequestException);
      await expect(controller.getMediaHub('c1', 'u1', { tab: 'media', from: 'not-a-date' })).rejects.toThrow(BadRequestException);
      await expect(controller.getMediaHub('c1', 'u1', { tab: 'media', from: '2026-02-31' })).rejects.toThrow(BadRequestException);
      await expect(
        controller.getMediaHub('c1', 'u1', { tab: 'media', from: '2026-12-12', to: '2026-12-01' }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        controller.getMediaHub('c1', 'u1', { tab: 'files', fileType: 'exe' }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        controller.getMediaHub('c1', 'u1', { tab: 'links', cursor: 'not-json' }),
      ).rejects.toThrow(BadRequestException);
      const badCursor = Buffer.from(JSON.stringify({ sentAt: 1, id: 'bad id!', linkIndex: -2 })).toString('base64url');
      await expect(
        controller.getMediaHub('c1', 'u1', { tab: 'links', cursor: badCursor }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  it('delegates all albums, wheels, live wheels, anonymous, calendar, planning, location, and polls endpoints', async () => {
    const c = controller as any;
    const calls: Array<Promise<any>> = [
      c.getAlbums('c1', 'u1'),
      c.getAlbumById('c1', 'a1', 'u1'),
      c.createAlbum('c1', 'u1', { title: 'Trip' }),
      c.updateAlbum('c1', 'a1', 'u1', { title: 'Trip 2' }),
      c.deleteAlbum('c1', 'a1', 'u1'),
      c.addPhotos('c1', 'a1', 'u1', { photos: [] }),
      c.deletePhoto('c1', 'a1', 'p1', 'u1'),
      c.getWheelFolders('c1', 'u1'),
      c.createWheelFolder('c1', 'u1', { name: 'Food' }),
      c.restoreWheelFolder('c1', 'f1', 'u1'),
      c.updateWheelFolder('c1', 'f1', 'u1', { name: 'Drinks' }),
      c.deleteWheelFolder('c1', 'f1', 'u1'),
      c.getWheels('c1', 'u1'),
      c.createWheel('c1', 'u1', { title: 'W1', options: [] }),
      c.spinAllWheels('c1', 'u1'),
      c.spinWheel('c1', 'w1', 'u1'),
      c.updateWheel('c1', 'w1', 'u1', { title: 'W2' }),
      c.deleteAllWheels('c1', 'u1'),
      c.deleteWheel('c1', 'w1', 'u1'),
      c.shareWheelResultsToChat('c1', 'u1', { results: ['A'] }),
      c.createLiveWheelStage('c1', 'u1', {}),
      c.joinLiveWheel('c1', 'u1'),
      c.liveSpinWheel('c1', 'u1', { wheelIds: ['w1'] }),
      c.liveRemoveResult('c1', 'u1', { wheelId: 'w1', optionIndex: 0 }),
      c.updateLiveWheelSettings('c1', 'u1', { soundEnabled: true }),
      c.closeLiveWheel('c1', 'u1'),
      c.leaveLiveWheel('c1', 'u1'),
      c.dismissLiveWheelCelebration('c1', 'u1'),
      c.getActiveLiveWheel('c1', 'u1'),
      c.getAnonymousPostsPage('c1', 'u1', '10', 'cur1'),
      c.getAnonymousPosts('c1', 'u1', '20', undefined),
      c.createAnonymousPost('c1', 'u1', { content: 'hi' }),
      c.reactAnonymousPost('c1', 'p1', 'u1', { emoji: '👍' }),
      c.deleteAnonymousPost('c1', 'p1', 'u1'),
      c.getUpcomingCalendarEvents('c1', 'u1', '5'),
      c.getUpcomingCalendarEvents('c1', 'u1', undefined),
      c.getCalendarEvents('c1', 'u1', '2026', '12'),
      c.getCalendarEvents('c1', 'u1', undefined, undefined),
      c.getCalendarEventById('c1', 'e1', 'u1'),
      c.createCalendarEvent('c1', 'u1', { eventTitle: 'Meet' }),
      c.updateCalendarEvent('c1', 'e1', 'u1', { eventTitle: 'Meet 2' }),
      c.cancelCalendarEvent('c1', 'e1', 'u1'),
      c.deleteCalendarEvent('c1', 'e1', 'u1'),
      c.shareCalendarEventToChat('c1', 'e1', 'u1'),
      c.respondEventRsvp('c1', 'e1', 'u1', { status: 'GOING' }),
      c.getPlanningSheets('c1', 'u1'),
      c.getPlanningSheetById('c1', 's1', 'u1', '20', '0'),
      c.getPlanningSheetById('c1', 's1', 'u1', undefined, undefined),
      c.createPlanningSheet('c1', 'u1', { title: 'Plan' }),
      c.updatePlanningSheet('c1', 's1', 'u1', { title: 'Plan 2' }),
      c.addSheetColumn('c1', 's1', 'u1', { name: 'Col' }),
      c.reorderSheetColumns('c1', 's1', 'u1', { columnIds: ['col1'] }),
      c.updateSheetColumn('c1', 's1', 'col1', 'u1', { name: 'Col 2' }),
      c.deleteSheetColumn('c1', 's1', 'col1', 'u1'),
      c.addSheetRow('c1', 's1', 'u1', { values: {} }),
      c.deleteSheetRow('c1', 's1', 'r1', 'u1'),
      c.updateSheetCell('c1', 's1', 'r1', 'u1', { columnId: 'col1', value: 'v' }),
      c.sharePlanningSheet('c1', 's1', 'u1', { channelId: 'ch1' }),
      c.deletePlanningSheet('c1', 's1', 'u1'),
      c.getActiveLiveLocations('c1', 'u1'),
      c.startLiveLocation('c1', 'u1', { latitude: 10, longitude: 106 }),
      c.updateLiveLocation('c1', 'u1', { latitude: 10, longitude: 106 }),
      c.stopLiveLocation('c1', 'u1'),
      c.getMeetingPoint('c1', 'u1'),
      c.setMeetingPoint('c1', 'u1', { latitude: 10, longitude: 106, name: 'Cafe' }),
      c.deleteMeetingPoint('c1', 'u1'),
      c.getPolls('c1', 'u1'),
      c.getPollById('c1', 'pl1', 'u1'),
      c.createPoll('c1', 'u1', { question: 'Lunch?' }),
      c.updatePoll('c1', 'pl1', 'u1', { question: 'Dinner?' }),
      c.votePoll('c1', 'pl1', 'u1', { optionIds: ['o1'] }),
      c.addPollOption('c1', 'pl1', 'u1', { optionText: 'New opt' }),
      c.liveClearResults('c1', 'u1'),
      c.closePoll('c1', 'pl1', 'u1'),
      c.deletePoll('c1', 'pl1', 'u1'),
    ];

    const results = await Promise.all(calls);
    expect(results).toHaveLength(calls.length);
    for (const r of results) {
      expect(r.success).toBe(true);
    }
  });
});
