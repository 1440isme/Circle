import { create } from 'zustand';
import { CircleEntity } from '@circle/types';

export type CircleManageTab =
  | 'menu'
  | 'chatInfo'
  | 'members'
  | 'privacySupport'
  | 'circleSettings'
  | 'supportReports';

interface CircleState {
  activeCircleId: string | null;
  activeCircle: CircleEntity | null;
  addCircleModalVisible: boolean;
  createModalVisible: boolean;
  joinModalVisible: boolean;
  circlePickerVisible: boolean;
  manageModalVisible: boolean;
  manageActiveTab: CircleManageTab;
  clearChatRequested: boolean;
  revokedCircleNotice: { circleId: string; circleName?: string } | null;
  entryRedirectConsumed: boolean;
  setActiveCircleId: (id: string | null) => void;
  setActiveCircle: (circle: CircleEntity | null) => void;
  setAddCircleModalVisible: (open: boolean) => void;
  setCreateModalVisible: (open: boolean) => void;
  setJoinModalVisible: (open: boolean) => void;
  setCirclePickerVisible: (open: boolean) => void;
  setManageModalVisible: (open: boolean, tab?: CircleManageTab) => void;
  setManageActiveTab: (tab: CircleManageTab) => void;
  setClearChatRequested: (requested: boolean) => void;
  systemSettingsSubView: 'appearance' | 'security' | 'sessions' | 'language' | 'help' | null;
  focusedModerationCaseId: string | null;
  openSystemSettings: (tab?: 'appearance' | 'security' | 'sessions' | 'language' | 'help', moderationCaseId?: string | null) => void;
  closeSystemSettings: () => void;
  setRevokedCircleNotice: (notice: { circleId: string; circleName?: string } | null) => void;
  consumeEntryRedirect: () => void;
  resetEntryRedirect: () => void;
}

export const useCircleStore = create<CircleState>((set) => ({
  activeCircleId: null,
  activeCircle: null,
  addCircleModalVisible: false,
  createModalVisible: false,
  joinModalVisible: false,
  circlePickerVisible: false,
  manageModalVisible: false,
  manageActiveTab: 'menu',
  clearChatRequested: false,
  revokedCircleNotice: null,
  entryRedirectConsumed: false,
  setActiveCircleId: (id) => set({ activeCircleId: id }),
  setActiveCircle: (circle) =>
    set({
      activeCircle: circle,
      activeCircleId: circle ? circle.id : null,
    }),
  setAddCircleModalVisible: (open) => set({ addCircleModalVisible: open }),
  setCreateModalVisible: (open) => set({ createModalVisible: open }),
  setJoinModalVisible: (open) => set({ joinModalVisible: open }),
  setCirclePickerVisible: (open) => set({ circlePickerVisible: open }),
  setManageModalVisible: (open, tab = 'menu') =>
    set({ manageModalVisible: open, manageActiveTab: tab }),
  setManageActiveTab: (tab) => set({ manageActiveTab: tab }),
  setClearChatRequested: (requested) => set({ clearChatRequested: requested }),
  systemSettingsSubView: null,
  focusedModerationCaseId: null,
  openSystemSettings: (tab = 'help', moderationCaseId = null) =>
    set({ systemSettingsSubView: tab, focusedModerationCaseId: moderationCaseId }),
  closeSystemSettings: () => set({ systemSettingsSubView: null, focusedModerationCaseId: null }),
  setRevokedCircleNotice: (notice) => set({ revokedCircleNotice: notice }),
  consumeEntryRedirect: () => set({ entryRedirectConsumed: true }),
  resetEntryRedirect: () => set({ entryRedirectConsumed: false }),
}));
