import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CallSessionDetailEntity, CircleEntity } from '@circle/types';
import { mergeActiveCircle } from '@/lib/circle-sync';

interface CircleState {
  activeCircleId: string | null;
  activeCircle: CircleEntity | null;
  activeCircleView: string; // 'general' | 'moments' | string
  activeChannelId: string | null;
  isAddCircleModalOpen: boolean;
  isCreateModalOpen: boolean;
  isJoinModalOpen: boolean;
  isManageModalOpen: boolean;
  isMobileDrawerOpen: boolean;
  manageActiveTab: 'chatInfo' | 'members' | 'privacySupport' | 'circleSettings' | 'supportReports' | 'requests';
  activeCallStageSession: CallSessionDetailEntity | null;
  /** Opens the call full size, or closes it with null. */
  setActiveCallStageSession: (session: CallSessionDetailEntity | null) => void;
  isCallMinimized: boolean;
  setCallMinimized: (minimized: boolean) => void;
  setActiveCircleId: (id: string | null) => void;
  setActiveCircle: (circle: CircleEntity | null) => void;
  setActiveCircleView: (view: string) => void;
  setActiveChannelId: (id: string | null) => void;
  setAddCircleModalOpen: (open: boolean) => void;
  setCreateModalOpen: (open: boolean) => void;
  setJoinModalOpen: (open: boolean) => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setManageModalOpen: (
    open: boolean,
    tab?: 'chatInfo' | 'members' | 'privacySupport' | 'circleSettings' | 'supportReports' | 'requests',
  ) => void;
  targetCalendarDate: string | null;
  targetCalendarEventId: string | null;
  calendarResetNonce: number;
  setTargetCalendarEvent: (dateStr: string | null, eventId?: string | null) => void;
  resetCalendarView: () => void;
  targetLocationCoords: { lat: number; lng: number } | null;
  setTargetLocationCoords: (coords: { lat: number; lng: number } | null) => void;
  notificationPollId: string | null;
  setNotificationPollId: (pollId: string | null) => void;
  notificationMessageId: string | null;
  setNotificationMessageId: (messageId: string | null) => void;
  notificationChannelId: string | null;
  setNotificationChannelId: (channelId: string | null) => void;
  targetPollId: string | null;
  setTargetPollId: (pollId: string | null) => void;
  activePlanningSheetId: string | null;
  setActivePlanningSheetId: (sheetId: string | null) => void;
  isSystemSettingsOpen: boolean;
  systemSettingsTab: 'appearance' | 'security' | 'sessions' | 'language' | 'help';
  focusedModerationCaseId: string | null;
  openSystemSettings: (tab?: 'appearance' | 'security' | 'sessions' | 'language' | 'help', moderationCaseId?: string | null) => void;
  closeSystemSettings: () => void;
  revokedCircleNotice: { circleId: string; circleName?: string } | null;
  setRevokedCircleNotice: (notice: { circleId: string; circleName?: string } | null) => void;
  entryRedirectConsumed: boolean;
  consumeEntryRedirect: () => void;
  resetEntryRedirect: () => void;
}

export const useCircleStore = create<CircleState>()(
  persist(
    (set) => ({
  activeCircleId: null,
  activeCircle: null,
  activeCircleView: 'chat',
  activeChannelId: null,
  activeCallStageSession: null,
  setActiveCallStageSession: (session) => set({ activeCallStageSession: session, isCallMinimized: false }),
  isCallMinimized: false,
  setCallMinimized: (minimized) => set({ isCallMinimized: minimized }),
  isAddCircleModalOpen: false,
  isCreateModalOpen: false,
  isJoinModalOpen: false,
  isManageModalOpen: false,
  isMobileDrawerOpen: false,
  manageActiveTab: 'chatInfo',
  setActiveCircleId: (id) => set({ activeCircleId: id }),
  targetLocationCoords: null,
  setTargetLocationCoords: (coords) => set({ targetLocationCoords: coords }),
  notificationPollId: null,
  setNotificationPollId: (pollId) => set({ notificationPollId: pollId }),
  notificationMessageId: null,
  setNotificationMessageId: (messageId) => set({ notificationMessageId: messageId }),
  notificationChannelId: null,
  setNotificationChannelId: (channelId) => set({ notificationChannelId: channelId }),
  targetPollId: null,
  setTargetPollId: (pollId) => set({ targetPollId: pollId }),
  activePlanningSheetId: null,
  setActivePlanningSheetId: (sheetId) => set({ activePlanningSheetId: sheetId }),
  revokedCircleNotice: null,
  setRevokedCircleNotice: (notice) => set({ revokedCircleNotice: notice }),
  entryRedirectConsumed: false,
  consumeEntryRedirect: () => set({ entryRedirectConsumed: true }),
  resetEntryRedirect: () => set({ entryRedirectConsumed: false }),
  setActiveCircle: (circle) => {
    set((state) => {
      if (!circle) {
        return {
          activeCircle: null,
          activeCircleId: null,
          activeChannelId: null,
          isMobileDrawerOpen: false,
        };
      }
      const mergedCircle = mergeActiveCircle(state.activeCircle, circle);
      if (mergedCircle === state.activeCircle) {
        return state;
      }
      const channels = (mergedCircle as any)?.channels;
      const defaultChannelId =
        channels && channels.length > 0
          ? state.activeChannelId && channels.some((c: any) => c.id === state.activeChannelId)
            ? state.activeChannelId
            : channels[0].id
          : null;
      return {
        activeCircle: mergedCircle,
        activeCircleId: mergedCircle.id,
        activeCircleView: state.activeCircleId === mergedCircle.id ? state.activeCircleView : 'chat',
        activeChannelId: defaultChannelId,
        // A data refresh of the same Circle must not close a drawer the member just opened.
        isMobileDrawerOpen: state.activeCircleId === mergedCircle.id && state.isMobileDrawerOpen,
      };
    });
  },
  setActiveCircleView: (view) => set({ activeCircleView: view, isMobileDrawerOpen: false }),
  setActiveChannelId: (id) => set({ activeChannelId: id }),
  setAddCircleModalOpen: (open) => set({ isAddCircleModalOpen: open }),
  setCreateModalOpen: (open) => set({ isCreateModalOpen: open }),
  setJoinModalOpen: (open) => set({ isJoinModalOpen: open }),
  setMobileDrawerOpen: (open) => set({ isMobileDrawerOpen: open }),
  setManageModalOpen: (open, tab = 'chatInfo') =>
    set({ isManageModalOpen: open, manageActiveTab: tab, isMobileDrawerOpen: false }),
  targetCalendarDate: null,
  targetCalendarEventId: null,
  calendarResetNonce: 0,
  setTargetCalendarEvent: (dateStr, eventId = null) =>
    set({ targetCalendarDate: dateStr, targetCalendarEventId: eventId }),
  resetCalendarView: () =>
    set((state) => ({
      targetCalendarDate: null,
      targetCalendarEventId: null,
      calendarResetNonce: state.calendarResetNonce + 1,
    })),
  isSystemSettingsOpen: false,
  systemSettingsTab: 'appearance',
  focusedModerationCaseId: null,
      openSystemSettings: (tab = 'appearance', moderationCaseId = null) =>
        set({ isSystemSettingsOpen: true, systemSettingsTab: tab, focusedModerationCaseId: moderationCaseId, isMobileDrawerOpen: false }),
      closeSystemSettings: () => set({ isSystemSettingsOpen: false, focusedModerationCaseId: null }),
    }),
    {
      name: 'circle_active_shell',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activeCircleId: state.activeCircleId,
        activeChannelId: state.activeChannelId,
        activeCircleView: state.activeCircleView,
        activeCircle: state.activeCircle
          ? ({
              id: state.activeCircle.id,
              name: state.activeCircle.name,
              avatarUrl: state.activeCircle.avatarUrl,
              role: state.activeCircle.role,
              isPrivate: state.activeCircle.isPrivate,
              memberCount: state.activeCircle.memberCount,
              maxMembers: state.activeCircle.maxMembers,
              ...((state.activeCircle as any).channels
                ? { channels: (state.activeCircle as any).channels }
                : {}),
            } as CircleEntity)
          : null,
      }),
    },
  ),
);

if (typeof window !== 'undefined') {
  (window as any).__circleStore = useCircleStore;
}
