import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { CirclesController } from './circles.controller';

describe('CirclesController', () => {
  it('enforces @Public() metadata only on invite preview and not on authenticated endpoints', () => {
    const reflector = new Reflector();
    expect(reflector.get<boolean>(IS_PUBLIC_KEY, CirclesController.prototype.getInvitePreview)).toBe(true);
    expect(reflector.get<boolean>(IS_PUBLIC_KEY, CirclesController.prototype.join)).toBeUndefined();
    expect(reflector.get<boolean>(IS_PUBLIC_KEY, CirclesController.prototype.findById)).toBeUndefined();
    expect(reflector.get<boolean>(IS_PUBLIC_KEY, CirclesController.prototype.markSeen)).toBeUndefined();
  });

  it('delegates all circle endpoints to CirclesService', async () => {
    const svc: any = {
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
      acceptMemberInvitation: jest.fn().mockResolvedValue({ id: 'c1' }),
      joinByInviteCode: jest.fn().mockResolvedValue({ id: 'c1' }),
      findUserCircles: jest.fn().mockResolvedValue([]),
      getHomeSummary: jest.fn().mockResolvedValue({ success: true, data: { circles: [], totalUnreadCount: 0 } }),
      markCircleSeen: jest.fn().mockResolvedValue({ success: true, data: { circleId: 'c1', scope: 'chat' } }),
      getSelectableFriends: jest.fn().mockResolvedValue([]),
      getInvitePreview: jest.fn().mockResolvedValue({ name: 'Team' }),
      findById: jest.fn().mockResolvedValue({ id: 'c1' }),
      update: jest.fn().mockResolvedValue({ id: 'c1' }),
      createCustomInviteCode: jest.fn().mockResolvedValue({ code: 'ABC' }),
      getCustomInvites: jest.fn().mockResolvedValue([]),
      getMembers: jest.fn().mockResolvedValue([]),
      addMembers: jest.fn().mockResolvedValue({ invited: 1 }),
      removeMember: jest.fn().mockResolvedValue({ removed: true }),
      updateMemberNickname: jest.fn().mockResolvedValue({ nickname: 'Ace' }),
      leaveCircle: jest.fn().mockResolvedValue({ left: true }),
      transferOwnership: jest.fn().mockResolvedValue({ transferred: true }),
      requestToJoin: jest.fn().mockResolvedValue({ id: 'jr1' }),
      getJoinRequests: jest.fn().mockResolvedValue([]),
      reviewJoinRequest: jest.fn().mockResolvedValue({ status: 'APPROVED' }),
      deleteCircle: jest.fn().mockResolvedValue({ deleted: true }),
      createReport: jest.fn().mockResolvedValue({ id: 'r1' }),
    };
    const ctrl = new CirclesController(svc);
    const user: any = { id: 'u1' };

    await ctrl.create(user, {} as any, 'en');
    await ctrl.acceptMemberInvitation(user, 'n1', 'en');
    await ctrl.join(user, {} as any, 'en');
    await ctrl.findMyCircles(user, 'en');
    await ctrl.getHomeSummary(user, 'en');
    expect(svc.getHomeSummary).toHaveBeenCalledWith('u1', 'en');
    await ctrl.markSeen(user, 'c1', { scope: 'chat' }, 'en');
    expect(svc.markCircleSeen).toHaveBeenCalledWith('c1', 'u1', 'chat', 'en');
    expect((await ctrl.getSelectableFriends(user)).success).toBe(true);
    await ctrl.getInvitePreview('ABC', undefined, 'en');
    expect(svc.getInvitePreview).toHaveBeenCalledWith('ABC', 'en', undefined);
    await ctrl.getInvitePreview('ABC', user, 'en');
    expect(svc.getInvitePreview).toHaveBeenCalledWith('ABC', 'en', 'u1');
    await ctrl.findById(user, 'c1', 'en');
    await ctrl.update(user, 'c1', {} as any, 'en');
    await ctrl.createInvite(user, 'c1', {} as any, 'en');
    await ctrl.getInvites(user, 'c1', 'en');
    await ctrl.getMembers(user, 'c1', 'en');
    await ctrl.addMembers(user, 'c1', { memberIds: ['u2'] } as any, 'en');
    await ctrl.removeMember(user, 'c1', 'm2', 'en');
    await ctrl.updateMemberNickname(user, 'c1', 'm2', { nickname: 'Ace' } as any, 'en');
    await ctrl.leave(user, 'c1', 'en');
    await ctrl.transferOwnership(user, 'c1', { newOwnerMemberId: 'm2' } as any, 'en');
    await ctrl.createJoinRequest(user, 'c1', {} as any, 'en');
    await ctrl.getJoinRequests(user, 'c1', 'en');
    await ctrl.reviewJoinRequest(user, 'c1', 'jr1', {} as any, 'en');
    await ctrl.deleteCircle(user, 'c1', 'en');
    await ctrl.createReport(user, 'c1', {} as any, 'en');

    expect(svc.createReport).toHaveBeenCalled();
  });
});
