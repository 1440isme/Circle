import { useEffectEvent } from 'react';
import { MobileLoadingIndicator } from '../common/MobileLoadingIndicator';
import { MobilePill } from '../common/MobilePill';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { webUserRadius } from '../ui/control-styles';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Avatar } from '../ui/Avatar';
import { Text, TextInput } from '../ui/UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  FileSpreadsheet,
  Plus,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
  Check,
  Table,
  Share2,
  CheckSquare,
  Square,
  LayoutGrid,
  Wallet,
  Edit3,
  MoreVertical,
  User,
  Users,
  Activity,
  Calendar,
  FileText,
  Tag,
  AlertCircle,
} from 'lucide-react-native';
import {
  getPlanningSheetsApi,
  getPlanningSheetDetailApi,
  createPlanningSheetApi,
  updatePlanningSheetApi,
  addSheetColumnApi,
  updateSheetColumnApi,
  reorderSheetColumnsApi,
  deleteSheetColumnApi,
  addSheetRowApi,
  deleteSheetRowApi,
  updateSheetCellApi,
  deletePlanningSheetApi,
  sharePlanningSheetApi,
  getCircleMembersApi,
} from '../../services/circle-tools.service';
import { getSocket } from '../../services/socket';
import { PlanningSheetEntity, SheetCellEntity } from '@circle/types';
import {
  ALL_EXPENSE_PARTICIPANTS,
  buildTripExpenseInitialRows,
  computePlanningSheetSummary,
  computeTripExpectedPerPerson,
  computeExpenseSettlement,
  EXPENSE_SETTLEMENT_NOTES_METADATA_KEY,
  encodeExpenseMemberValue,
  encodeExpenseParticipantSelection,
  ExpenseMember,
  getExpenseSettlementNotes,
  formatVnd,
  getExpenseMemberLabel,
  getExpenseParticipantIds,
  getExpenseSplitMemberIds,
  isExpensePayerColumn,
  isExpenseSplitColumn,
  parseVnd,
  PRESET_COLUMNS,
  ColumnPreset,
  PlanningTemplateType,
  SheetColumnType,
  SELECTABLE_PLANNING_TEMPLATE_TYPES,
  SHEET_COLUMN_TYPES,
  resolveExpenseMemberId, getUiExt, getPlanningTemplate } from '@circle/shared';
import { ColorTheme } from '../../constants/theme';
import { getGlassTheme } from '../../constants/glass-theme';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { MobileConfirmModal } from '../ui/MobileConfirmModal';
import {
  MobileUtilityFab,
  MobileUtilityHeader,
  MobileUtilityIconButton,
} from '../common/MobileUtilityHeader';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import { MobileInlineComposerBar } from '../common/MobileInlineComposerBar';
import { MobileCenterPopupModal } from '../ui/MobileCenterPopupModal';
import { useAuthStore } from '../../stores/auth.store';

import { MOBILE_PALETTE } from '../../constants/theme';

interface MobilePlanningViewProps {
  circleId: string;
  onBack?: () => void;
  onRegisterBack?: (handler: (() => boolean) | null) => void;
}

export const MobilePlanningView: React.FC<MobilePlanningViewProps> = ({
  circleId,
  onBack,
  onRegisterBack,
}) => {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const isGlass = uiStyle === 'glass';
  const glassTheme = useMemo(() => getGlassTheme(isDark, uiStyle), [isDark, uiStyle]);
  const { t, locale } = useLanguageStore();
  const insets = useSafeAreaInsets();
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const headerButtonTop = Math.max(insets.top + 8, 16);
  const topClearance = Math.max(insets.top + 56, Platform.OS === 'ios' ? 88 : 72);
  const bottomClearance = Math.max(insets.bottom + 24, 32);
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [sheets, setSheets] = useState<PlanningSheetEntity[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(true);
  const [membersLoadError, setMembersLoadError] = useState<string | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<PlanningSheetEntity | null>(null);
  const selectedSheetRef = useRef<PlanningSheetEntity | null>(null);
  selectedSheetRef.current = selectedSheet;
  const [settlementSheet, setSettlementSheet] = useState<PlanningSheetEntity | null>(null);
  const [settlementNotesDraft, setSettlementNotesDraft] = useState<Record<string, string>>({});
  const [isSavingSettlementNotes, setIsSavingSettlementNotes] = useState(false);
  const [settlementNotesSaveError, setSettlementNotesSaveError] = useState<string | null>(null);
  const [settlementNotesSaved, setSettlementNotesSaved] = useState(false);
  const settlementNotesDraftRef = useRef<Record<string, string>>({});
  const savedSettlementNotesRef = useRef<Record<string, string>>({});
  const settlementMetadataRef = useRef<Record<string, unknown>>({});
  const settlementNotesQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const settlementNotesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isExpenseParticipantsOpen, setIsExpenseParticipantsOpen] = useState(false);
  const [participantDraftIds, setParticipantDraftIds] = useState<string[]>([]);
  const [isParticipantDraftInitialized, setIsParticipantDraftInitialized] = useState(false);
  const [isSavingParticipants, setIsSavingParticipants] = useState(false);

  const expenseMembers = useMemo<ExpenseMember[]>(
    () =>
      members.map((member) => {
        const displayName =
          member.nickname ||
          member.user?.profile?.displayName ||
          member.user?.username ||
          t.collab.memberDefault;
        return {
          id: member.userId,
          displayName,
          aliases: [
            member.nickname,
            member.user?.profile?.displayName,
            member.user?.username,
            ...(member.userId === currentUserId ? ['Tôi', 'Me'] : []),
          ],
        };
      }),
    [members, currentUserId, t.collab.memberDefault],
  );

  // View Mode: 'cards' (default ergonomic list for mobile) or 'table' (matrix grid)
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [isLoading, setIsLoading] = useState(true);
  const [isAddingRow, setIsAddingRow] = useState(false);
  const [isSharingSheet, setIsSharingSheet] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);

  // Inline feedback & Unified confirmation modal
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isDeletingSheet, setIsDeletingSheet] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: 'sheet' | 'column' | 'row';
    id?: string;
    title: string;
    description?: string;
  } | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  // Modal: Create Sheet with Template Picker
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<PlanningTemplateType>('custom');
  const [draftColumns, setDraftColumns] = useState<{ title: string; type: SheetColumnType }[]>([]);
  const [columnsDirty, setColumnsDirty] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isCreatingTripFund, setIsCreatingTripFund] = useState(false);
  const [tripExpenseNavigation, setTripExpenseNavigation] = useState<{
    itineraryId: string;
    expenseSheetId: string;
  } | null>(null);

  // Modal: Rename Sheet Title (CRUD Sheet Update)
  const [isRenameSheetModalOpen, setIsRenameSheetModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);

  // Modal: Add / Manage / Edit Columns
  const [isAddColumnModalOpen, setIsAddColumnModalOpen] = useState(false);
  const [isManageColumnsOpen, setIsManageColumnsOpen] = useState(false);
  const [returnToManageColumns, setReturnToManageColumns] = useState(false);
  const [activeDeleteRowId, setActiveDeleteRowId] = useState<string | null>(null);
  const [editingColumn, setEditingColumn] = useState<{ id: string; title: string; type: SheetColumnType } | null>(null);
  const [editColError, setEditColError] = useState<string | null>(null);
  const [isRenamingColumn, setIsRenamingColumn] = useState(false);
  const [isReorderingColumn, setIsReorderingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const [newColumnType, setNewColumnType] = useState<SheetColumnType>('text');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [addColError, setAddColError] = useState<string | null>(null);
  const [isAddingCol, setIsAddingCol] = useState(false);
  const deferredModalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modal: Edit Cell (with Auto-save)
  const [editingCell, setEditingCell] = useState<{
    cellId: string;
    columnTitle: string;
    columnType?: string;
    value: string;
  } | null>(null);
  const [editCellError, setEditCellError] = useState<string | null>(null);
  const [isSavingCell, setIsSavingCell] = useState(false);
  const [isInitialCursorEnd, setIsInitialCursorEnd] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const autoSaveDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (editingCell?.cellId) {
      setIsInitialCursorEnd(true);
    } else {
      setIsInitialCursorEnd(false);
    }
  }, [editingCell?.cellId, editingCell?.columnType]);

  // Modal: Member Assignee Picker (1-tap auto-save)
  const [memberPickerCell, setMemberPickerCell] = useState<{
    cellId: string;
    currentVal: string;
    mode: 'single' | 'multiple';
    isPayer: boolean;
    selectedMemberIds: string[];
    availableMemberIds: string[];
    multipleTitle: string;
  } | null>(null);

  const showNotice = (message: string, type: 'success' | 'error' = 'error') => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    setStatusNotice({ type, message });
    statusTimerRef.current = setTimeout(() => {
      setStatusNotice(null);
    }, 2800);
  };

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
      if (autoSaveDebounceTimerRef.current) clearTimeout(autoSaveDebounceTimerRef.current);
      if (settlementNotesTimerRef.current) clearTimeout(settlementNotesTimerRef.current);
      if (deferredModalTimerRef.current) clearTimeout(deferredModalTimerRef.current);
    };
  }, []);

  // Back handling
  useEffect(() => {
    if (onRegisterBack) {
      if (selectedSheet) {
        onRegisterBack(() => {
          setConfirmModal(null);
          if (
            tripExpenseNavigation?.expenseSheetId === selectedSheet.id &&
            selectedSheet.templateType === 'expense'
          ) {
            const itinerary = sheets.find(
              (sheet) => sheet.id === tripExpenseNavigation.itineraryId,
            );
            if (itinerary) setSelectedSheet(itinerary);
            else setSelectedSheet(null);
          } else {
            setSelectedSheet(null);
          }
          return true;
        });
      } else {
        onRegisterBack(null);
      }
    }
    return () => {
      onRegisterBack?.(null);
    };
  }, [selectedSheet, onRegisterBack, tripExpenseNavigation, sheets]);

  const loadSheets = async () => {
    try {
      setIsLoading(true);
      const data = await getPlanningSheetsApi(circleId);
      setSheets(data);
    } catch (err: any) {
      showNotice(err?.message || t.collab.loadSheetsError, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const loadMembers = async () => {
    setIsLoadingMembers(true);
    setMembersLoadError(null);
    try {
      const data = await getCircleMembersApi(circleId);
      setMembers(Array.isArray(data) ? data : []);
    } catch {
      setMembersLoadError(t.collab.expenseMembersLoadError);
    } finally {
      setIsLoadingMembers(false);
    }
  };

  const loadSheetDetail = async (sheetId: string, silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const data = await getPlanningSheetDetailApi(circleId, sheetId);
      setSelectedSheet(data);
    } catch (err: any) {
      showNotice(err?.message || t.collab.loadSheetDetailError, 'error');
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  const onLoadSheetsRequested = useEffectEvent((...args: Parameters<typeof loadSheets>) => loadSheets(...args));
  const onLoadMembersRequested = useEffectEvent((...args: Parameters<typeof loadMembers>) => loadMembers(...args));
  const onLoadSheetDetailRequested = useEffectEvent((...args: Parameters<typeof loadSheetDetail>) => loadSheetDetail(...args));

  useEffect(() => {
    setSelectedSheet(null);
    setConfirmModal(null);
    setMembers([]);
    setMembersLoadError(null);
    void onLoadSheetsRequested();
    void onLoadMembersRequested();
  }, [circleId]);

  // Real-time Socket Synchronization
  useEffect(() => {
    let isSubscribed = true;
    void getSocket().then((socket) => {
      if (!socket || !isSubscribed) return;

      const handleUpdate = (payload: any) => {
        void onLoadSheetsRequested();
        if (
          selectedSheetRef.current &&
          (payload?.sheetId === selectedSheetRef.current.id || !payload?.sheetId)
        ) {
          void onLoadSheetDetailRequested(selectedSheetRef.current.id, true);
        }
      };

      const handleDeleted = (payload: any) => {
        void onLoadSheetsRequested();
        if (selectedSheetRef.current?.id === payload?.sheetId) {
          setSelectedSheet(null);
        }
      };

      socket.on('circle:sheet-cell-updated', handleUpdate);
      socket.on('circle:sheet-structure-updated', handleUpdate);
      socket.on('circle:sheet-deleted', handleDeleted);
    });

    return () => {
      isSubscribed = false;
    };
  }, [circleId]);

  // Join the feature room of every sheet in this circle: sheet broadcasts
  // are feature-scoped, so viewers must opt in per sheet to keep receiving
  // cell/structure/delete updates in realtime.
  const sheetIdsKey = sheets.map((sheet) => sheet.id).join(',');
  useEffect(() => {
    if (!sheetIdsKey) return;
    let isSubscribed = true;
    let activeSocket: Awaited<ReturnType<typeof getSocket>> | null = null;
    const ids = sheetIdsKey.split(',');
    void getSocket().then((socket) => {
      if (!socket || !isSubscribed) return;
      activeSocket = socket;
      ids.forEach((id) =>
        socket.emit('circle:join-feature', { circleId, feature: `sheet:${id}` }),
      );
    });

    return () => {
      isSubscribed = false;
      ids.forEach((id) =>
        activeSocket?.emit('circle:leave-feature', { circleId, feature: `sheet:${id}` }),
      );
    };
  }, [circleId, sheetIdsKey]);

  const activeExpenseParticipantIds = useMemo(
    () =>
      selectedSheet
        ? getExpenseParticipantIds(selectedSheet.metadata, expenseMembers)
        : [],
    [selectedSheet, expenseMembers],
  );
  const tripExpectedPerPerson = useMemo(
    () =>
      selectedSheet?.templateType === 'trip'
        ? computeTripExpectedPerPerson(selectedSheet, activeExpenseParticipantIds.length)
        : 0,
    [selectedSheet, activeExpenseParticipantIds.length],
  );
  useEffect(() => {
    if (
      isExpenseParticipantsOpen &&
      !isParticipantDraftInitialized &&
      !isLoadingMembers &&
      expenseMembers.length > 0
    ) {
      setParticipantDraftIds(getExpenseParticipantIds(selectedSheet?.metadata, expenseMembers));
      setIsParticipantDraftInitialized(true);
    }
  }, [
    isExpenseParticipantsOpen,
    isParticipantDraftInitialized,
    isLoadingMembers,
    expenseMembers,
    selectedSheet?.metadata,
  ]);
  const settlementEntries = useMemo(
    () =>
      settlementSheet
        ? computeExpenseSettlement(
            settlementSheet,
            expenseMembers,
            getExpenseParticipantIds(settlementSheet.metadata, expenseMembers),
            t.collab.unassignedMember,
            currentUserId,
          )
        : [],
    [settlementSheet, expenseMembers, currentUserId, t.collab.unassignedMember],
  );

  // Use the selected Circle participants for all planning summaries.
  const sheetSummary = useMemo(() => {
    if (!selectedSheet) return null;
    return computePlanningSheetSummary(
      selectedSheet,
      Math.max(1, activeExpenseParticipantIds.length),
    );
  }, [selectedSheet, activeExpenseParticipantIds.length]);

  const isMemberColumn = (col: { columnType?: string; columnTitle: string }) => {
    if (col.columnType === 'member') return true;
    const lower = col.columnTitle.toLowerCase();
    return (
      lower.includes('người') ||
      lower.includes('phụ trách') ||
      lower.includes('thực hiện') ||
      lower.includes('trả') ||
      lower.includes('assignee') ||
      lower.includes('member') ||
      isExpenseSplitColumn(col)
    );
  };

  const getColumnDisplayTitle = (col: { id: string; columnTitle: string }) =>
    selectedSheet?.templateType === 'expense' && selectedSheet.columns[0]?.id === col.id
      ? t.collab.expenseNameColumn
      : col.columnTitle;

  const getColumnTypeLabel = (type: SheetColumnType) => {
    const labelMap: Partial<Record<SheetColumnType, string>> = {
      text: t.collab.columnTypeText,
      member: t.collab.columnTypeMember,
      currency: t.collab.columnTypeCurrency,
      checkbox: t.collab.columnTypeCheckbox,
      status: t.collab.columnTypeStatus,
    };
    return labelMap[type] || t.collab.columnTypeText;
  };

  const openEditColumn = (
    col: { id: string; columnTitle: string; columnType?: string },
    fromManageList = false,
  ) => {
    const resolvedType = (col.columnType || (isMemberColumn(col) ? 'member' : 'text')) as SheetColumnType;
    setEditColError(null);
    setReturnToManageColumns(fromManageList);
    setEditingColumn({
      id: col.id,
      title: getColumnDisplayTitle(col),
      type: resolvedType,
    });
  };

  const requestDeleteColumn = (
    col: { id: string; columnTitle: string; columnType?: string },
    closeSheetFirst = false,
  ) => {
    if (!selectedSheet) return;
    const affectsExpenseSplit =
      selectedSheet.templateType === 'expense' &&
      (isExpensePayerColumn(col) ||
        isExpenseSplitColumn(col) ||
        col.columnType === 'currency');
    const nextConfirm = {
      isOpen: true,
      type: 'column' as const,
      id: col.id,
      title: t.collab.deleteColumn,
      description: affectsExpenseSplit
        ? t.collab.deleteExpenseFormulaColumnConfirm
        : t.collab.deleteColumnConfirm,
    };
    if (closeSheetFirst) {
      setEditingColumn(null);
      setIsManageColumnsOpen(false);
      setReturnToManageColumns(false);
      if (deferredModalTimerRef.current) clearTimeout(deferredModalTimerRef.current);
      deferredModalTimerRef.current = setTimeout(() => {
        setConfirmModal(nextConfirm);
      }, 220);
    } else {
      setConfirmModal(nextConfirm);
    }
  };

  const handleOpenCreateModal = () => {
    setCreateError(null);
    setSelectedTemplate('custom');
    setNewTitle('');
    setIsCreateModalOpen(true);
  };

  const getTemplateDefaultTitle = (templateType: PlanningTemplateType) => {
    const titles: Record<PlanningTemplateType, string> = {
      expense: t.collab.templateExpenseTitle,
      packing: t.collab.templatePackingTitle,
      trip: t.collab.templateTripTitle,
      task: t.collab.templateTaskTitle,
      custom: t.collab.templateCustomTitle,
    };
    return titles[templateType];
  };

  useEffect(() => {
    if (!isCreateModalOpen) return;
    const tpl = getPlanningTemplate(selectedTemplate, locale === 'en' ? 'en' : 'vi');
    setDraftColumns(tpl.columns.map((col) => ({ title: col.columnTitle, type: col.columnType })));
    setColumnsDirty(false);
  }, [isCreateModalOpen, selectedTemplate, locale]);

  const handleCreateSheet = async () => {
    const titleToUse =
      newTitle.trim() ||
      getTemplateDefaultTitle(selectedTemplate) ||
      t.collab.createSheet;

    try {
      setIsCreating(true);
      setCreateError(null);
      const validDraftColumns = draftColumns
        .map((col) => ({ columnTitle: col.title.trim(), columnType: col.type }))
        .filter((col) => col.columnTitle.length > 0);
      const created = await createPlanningSheetApi(circleId, {
        title: titleToUse,
        templateType: selectedTemplate,
        locale,
        columns: columnsDirty && validDraftColumns.length > 0 ? validDraftColumns : undefined,
      });
      setNewTitle('');
      setIsCreateModalOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.planningSheetCreated, 'success');
      void loadSheets();
      setSelectedSheet(created);
      setConfirmModal(null);
    } catch (err: any) {
      setCreateError(err?.message || t.collab.createSheetError);
    } finally {
      setIsCreating(false);
    }
  };

  const handleOpenOrCreateTripFund = async () => {
    if (!selectedSheet || selectedSheet.templateType !== 'trip') return;
    const expectedExpenseTitle = t.collab.tripExpenseSheetTitle.replace(
      '{itinerary}',
      selectedSheet.title,
    );
    const existingExpenseSheet =
      (tripExpenseNavigation?.itineraryId === selectedSheet.id
        ? sheets.find((sheet) => sheet.id === tripExpenseNavigation.expenseSheetId)
        : undefined) ||
      sheets.find(
        (sheet) =>
          sheet.templateType === 'expense' &&
          sheet.title.trim().toLowerCase() === expectedExpenseTitle.trim().toLowerCase(),
      );

    if (existingExpenseSheet) {
      setTripExpenseNavigation({
        itineraryId: selectedSheet.id,
        expenseSheetId: existingExpenseSheet.id,
      });
      setSelectedSheet(existingExpenseSheet);
      void loadSheetDetail(existingExpenseSheet.id, true);
      return;
    }

    setIsCreatingTripFund(true);
    try {
      const created = await createPlanningSheetApi(circleId, {
        title: expectedExpenseTitle,
        templateType: 'expense',
        locale,
        initialRows: buildTripExpenseInitialRows(selectedSheet),
      });
      setSheets((current) => [created, ...current.filter((sheet) => sheet.id !== created.id)]);
      setTripExpenseNavigation({ itineraryId: selectedSheet.id, expenseSheetId: created.id });
      setSelectedSheet(created);
      await loadSheetDetail(created.id, true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.planningSheetCreated, 'success');
    } catch (error: any) {
      showNotice(error?.message || t.collab.createSheetError, 'error');
    } finally {
      setIsCreatingTripFund(false);
    }
  };

  // Sheet Title Rename (Auto-save)
  const handleSaveRenameSheet = async () => {
    if (!selectedSheet || !renameDraft.trim() || isRenaming) return;
    try {
      setIsRenaming(true);
      const updated = await updatePlanningSheetApi(circleId, selectedSheet.id, {
        title: renameDraft.trim(),
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.autoSaved || (getUiExt(locale).saved), 'success');
      setSelectedSheet(updated);
      setIsRenameSheetModalOpen(false);
      void loadSheets();
    } catch (err: any) {
      showNotice(err?.message || t.collab.createSheetError, 'error');
    } finally {
      setIsRenaming(false);
    }
  };

  const handleOpenAddColModal = () => {
    setAddColError(null);
    setNewColumnTitle('');
    setNewColumnType('text');
    setSelectedPresetId(null);
    setIsAddColumnModalOpen(true);
  };

  const handleSelectPreset = (preset: ColumnPreset) => {
    setSelectedPresetId(preset.id);
    const presetLabel = locale === 'vi' ? preset.defaultTitle : preset.enTitle;
    setNewColumnTitle(presetLabel);
    setNewColumnType(preset.type);
  };

  const handleAddColumn = async () => {
    if (!selectedSheet) return;
    if (!newColumnTitle.trim()) {
      setAddColError(t.collab.newColumnTitlePrompt);
      return;
    }

    try {
      setIsAddingCol(true);
      setAddColError(null);
      const updated = await addSheetColumnApi(circleId, selectedSheet.id, {
        columnTitle: newColumnTitle.trim(),
        columnType: newColumnType,
      });
      setNewColumnTitle('');
      setIsAddColumnModalOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.planningColumnAdded, 'success');
      setSelectedSheet(updated);
      void loadSheets();
    } catch (err: any) {
      setAddColError(err?.message || t.collab.addColumnError);
    } finally {
      setIsAddingCol(false);
    }
  };

  const handleAddRow = async () => {
    if (!selectedSheet || isAddingRow) return;

    try {
      setIsAddingRow(true);
      const updated = await addSheetRowApi(circleId, selectedSheet.id, {});
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      showNotice(t.collab.planningRowAdded, 'success');
      setSelectedSheet(updated);
      void loadSheets();
    } catch (err: any) {
      showNotice(err?.message || t.collab.addRowError, 'error');
    } finally {
      setIsAddingRow(false);
    }
  };

  const handleDeleteRow = async (rowId: string) => {
    if (!selectedSheet) return;
    try {
      const updated = await deleteSheetRowApi(circleId, selectedSheet.id, rowId);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setSelectedSheet(updated);
      void loadSheets();
    } catch (err: any) {
      showNotice(err?.message || t.collab.deleteRow, 'error');
    }
  };

  const handleDeleteColumn = async (columnId: string) => {
    if (!selectedSheet) return;
    try {
      const updated = await deleteSheetColumnApi(circleId, selectedSheet.id, columnId);
      setEditingCell(null);
      setMemberPickerCell(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      showNotice(t.collab.planningColumnDeleted, 'success');
      setSelectedSheet(updated);
      void loadSheets();
    } catch (err: any) {
      showNotice(err?.message || t.collab.deleteColumn, 'error');
    }
  };

  const handleSaveRenameColumn = async () => {
    if (!selectedSheet || !editingColumn || isRenamingColumn) return;
    if (!editingColumn.title.trim()) {
      setEditColError(t.collab.newColumnTitlePrompt);
      return;
    }
    setIsRenamingColumn(true);
    setEditColError(null);
    try {
      const updated = await updateSheetColumnApi(circleId, selectedSheet.id, editingColumn.id, {
        columnTitle: editingColumn.title.trim(),
        columnType: editingColumn.type,
      });
      setSelectedSheet(updated);
      setEditingColumn(null);
      if (!returnToManageColumns) {
        setIsManageColumnsOpen(false);
      }
      setReturnToManageColumns(false);
      void loadSheets();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.autoSaved || getUiExt(locale).saved, 'success');
    } catch (err: any) {
      const msg = err?.message || t.common.error;
      setEditColError(msg);
      showNotice(msg, 'error');
    } finally {
      setIsRenamingColumn(false);
    }
  };

  const handleMoveColumn = async (columnId: string, direction: -1 | 1) => {
    if (!selectedSheet || isReorderingColumn) return;
    const ids = (selectedSheet.columns || []).map((col) => col.id);
    const idx = ids.indexOf(columnId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= ids.length) return;
    [ids[swapIdx], ids[idx]] = [ids[idx]!, ids[swapIdx]!];
    setIsReorderingColumn(true);
    try {
      void Haptics.selectionAsync();
      const updated = await reorderSheetColumnsApi(circleId, selectedSheet.id, { columnIds: ids });
      setSelectedSheet(updated);
      void loadSheets();
    } catch (err: any) {
      showNotice(err?.message || t.common.error, 'error');
    } finally {
      setIsReorderingColumn(false);
    }
  };

  // Instant Checkbox Toggle (1-tap, no modal, auto-save)
  const handleToggleCheckbox = async (cell: SheetCellEntity) => {
    if (!selectedSheet) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const nextVal = cell.cellValue === 'true' ? '' : 'true';
    try {
      await updateSheetCellApi(circleId, selectedSheet.id, cell.id, {
        cellValue: nextVal,
      });
      void loadSheetDetail(selectedSheet.id, true);
    } catch (err: any) {
      showNotice(err?.message || t.collab.updateCellError, 'error');
    }
  };

  // Instant Status Cycle (1-tap, no modal, auto-save)
  const handleCycleStatus = async (cell: SheetCellEntity) => {
    if (!selectedSheet) return;
    void Haptics.selectionAsync();
    const current = cell.cellValue || 'todo';
    const nextStatus = current === 'todo' ? 'in_progress' : current === 'in_progress' ? 'done' : 'todo';
    try {
      await updateSheetCellApi(circleId, selectedSheet.id, cell.id, {
        cellValue: nextStatus,
      });
      void loadSheetDetail(selectedSheet.id, true);
    } catch (err: any) {
      showNotice(err?.message || t.collab.updateCellError, 'error');
    }
  };

  const openMemberPicker = (
    cellId: string,
    currentValue: string,
    column: { columnTitle: string },
  ) => {
    const isSplitColumn = isExpenseSplitColumn(column);
    const isPayer = isExpensePayerColumn(column);
    const isMultipleSelection =
      isSplitColumn || selectedSheet?.templateType !== 'expense';
    const availableMemberIds =
      isMultipleSelection || (selectedSheet?.templateType === 'expense' && isPayer)
        ? activeExpenseParticipantIds
        : expenseMembers.map((member) => member.id);
    setMemberPickerCell({
      cellId,
      currentVal: currentValue,
      mode: isMultipleSelection ? 'multiple' : 'single',
      isPayer,
      selectedMemberIds: isMultipleSelection
        ? getExpenseSplitMemberIds(
            currentValue,
            expenseMembers,
            availableMemberIds,
            currentUserId,
          )
        : [resolveExpenseMemberId(currentValue, expenseMembers, currentUserId)].filter(
            (memberId): memberId is string => Boolean(memberId),
          ),
      availableMemberIds,
      multipleTitle: isSplitColumn
        ? t.collab.selectExpenseParticipants
        : t.collab.selectResponsibleMembers,
    });
  };

  const handleSelectMember = async (memberIdOrValue: string) => {
    if (!memberPickerCell || !selectedSheet) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const cellId = memberPickerCell.cellId;
    const selectedMember = expenseMembers.find((member) => member.id === memberIdOrValue);
    const cellValue =
      memberPickerCell.isPayer && selectedMember
        ? encodeExpenseMemberValue(selectedMember.id)
        : selectedMember?.displayName || memberIdOrValue;
    setMemberPickerCell(null);
    try {
      await updateSheetCellApi(circleId, selectedSheet.id, cellId, {
        cellValue,
      });
      showNotice(t.collab.autoSaved || (getUiExt(locale).saved), 'success');
      void loadSheetDetail(selectedSheet.id, true);
    } catch (err: any) {
      showNotice(err?.message || t.collab.updateCellError, 'error');
    }
  };

  const toggleMemberPickerSelection = (memberId: string) => {
    setMemberPickerCell((picker) => {
      if (!picker) return picker;
      const selected = new Set(picker.selectedMemberIds);
      if (selected.has(memberId)) selected.delete(memberId);
      else selected.add(memberId);
      return { ...picker, selectedMemberIds: [...selected] };
    });
  };

  const saveMemberPickerSelection = async () => {
    if (
      !memberPickerCell ||
      memberPickerCell.mode !== 'multiple' ||
      !selectedSheet ||
      memberPickerCell.selectedMemberIds.length === 0
    ) {
      return;
    }

    const isAllParticipants =
      memberPickerCell.selectedMemberIds.length === memberPickerCell.availableMemberIds.length &&
      memberPickerCell.availableMemberIds.every((memberId) =>
        memberPickerCell.selectedMemberIds.includes(memberId),
      );
    const cellValue = isAllParticipants
      ? ALL_EXPENSE_PARTICIPANTS
      : encodeExpenseParticipantSelection(memberPickerCell.selectedMemberIds);
    const cellId = memberPickerCell.cellId;
    setMemberPickerCell(null);
    try {
      await updateSheetCellApi(circleId, selectedSheet.id, cellId, { cellValue });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.autoSaved, 'success');
      void loadSheetDetail(selectedSheet.id, true);
    } catch (error: any) {
      showNotice(error?.message || t.collab.updateCellError, 'error');
    }
  };

  const openExpenseParticipantPicker = () => {
    setParticipantDraftIds(activeExpenseParticipantIds);
    setIsParticipantDraftInitialized(false);
    setIsExpenseParticipantsOpen(true);
  };

  const openSettlementDetails = (sheet: PlanningSheetEntity) => {
    const notes = getExpenseSettlementNotes(sheet.metadata);
    settlementNotesDraftRef.current = notes;
    savedSettlementNotesRef.current = notes;
    settlementMetadataRef.current = sheet.metadata || {};
    setSettlementNotesDraft(notes);
    setSettlementNotesSaveError(null);
    setSettlementNotesSaved(false);
    setSettlementSheet(sheet);
  };

  const persistSettlementNotes = (sheetId: string, draft: Record<string, string>) => {
    const save = settlementNotesQueueRef.current.then(async () => {
      const saved = savedSettlementNotesRef.current;
      if (
        Object.keys(saved).length === Object.keys(draft).length &&
        Object.keys(saved).every((memberId) => saved[memberId] === draft[memberId])
      ) {
        return true;
      }

      setIsSavingSettlementNotes(true);
      setSettlementNotesSaveError(null);
      try {
        const updated = await updatePlanningSheetApi(circleId, sheetId, {
          metadata: {
            ...settlementMetadataRef.current,
            [EXPENSE_SETTLEMENT_NOTES_METADATA_KEY]: draft,
          },
        });
        settlementMetadataRef.current = updated.metadata || {
          ...settlementMetadataRef.current,
          [EXPENSE_SETTLEMENT_NOTES_METADATA_KEY]: draft,
        };
        savedSettlementNotesRef.current = draft;
        setSettlementNotesSaved(true);
        setSelectedSheet((current) => (current?.id === updated.id ? updated : current));
        setSettlementSheet((current) => (current?.id === updated.id ? updated : current));
        return true;
      } catch (error: any) {
        setSettlementNotesSaveError(error?.message || t.collab.updateCellError);
        return false;
      } finally {
        setIsSavingSettlementNotes(false);
      }
    });
    settlementNotesQueueRef.current = save;
    return save;
  };

  const updateSettlementNote = (memberId: string, value: string) => {
    const draft = { ...settlementNotesDraftRef.current, [memberId]: value };
    settlementNotesDraftRef.current = draft;
    setSettlementNotesDraft(draft);
    setSettlementNotesSaveError(null);
    setSettlementNotesSaved(false);
    if (settlementNotesTimerRef.current) clearTimeout(settlementNotesTimerRef.current);
    const sheetId = settlementSheet?.id;
    if (sheetId) {
      settlementNotesTimerRef.current = setTimeout(() => {
        settlementNotesTimerRef.current = null;
        void persistSettlementNotes(sheetId, draft);
      }, 500);
    }
  };

  const closeSettlementDetails = async () => {
    if (settlementNotesTimerRef.current) {
      clearTimeout(settlementNotesTimerRef.current);
      settlementNotesTimerRef.current = null;
    }
    if (
      !settlementSheet ||
      (await persistSettlementNotes(settlementSheet.id, settlementNotesDraftRef.current))
    ) {
      setSettlementSheet(null);
    }
  };

  const saveExpenseParticipants = async () => {
    if (!selectedSheet || isSavingParticipants || participantDraftIds.length === 0) return;
    setIsSavingParticipants(true);
    try {
      const updated = await updatePlanningSheetApi(circleId, selectedSheet.id, {
        metadata: {
          ...(selectedSheet.metadata || {}),
          expenseParticipantIds: participantDraftIds,
        },
      });
      setSelectedSheet(updated);
      setIsExpenseParticipantsOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.autoSaved, 'success');
      void loadSheets();
    } catch (error: any) {
      showNotice(error?.message || t.collab.updateCellError, 'error');
    } finally {
      setIsSavingParticipants(false);
    }
  };

  // Cell Text/Currency Auto-save with Debounce
  const handleCellTextChange = (text: string) => {
    if (!editingCell || !selectedSheet) return;
    setEditingCell((prev) => (prev ? { ...prev, value: text } : null));

    if (autoSaveDebounceTimerRef.current) clearTimeout(autoSaveDebounceTimerRef.current);
    autoSaveDebounceTimerRef.current = setTimeout(async () => {
      try {
        await updateSheetCellApi(circleId, selectedSheet.id, editingCell.cellId, {
          cellValue: text,
        });
        void loadSheetDetail(selectedSheet.id, true);
      } catch {
        // silent fail on debounce
      }
    }, 600);
  };

  const handleSaveCellModal = async () => {
    if (!editingCell || !selectedSheet || isSavingCell) return;
    if (autoSaveDebounceTimerRef.current) clearTimeout(autoSaveDebounceTimerRef.current);

    try {
      setIsSavingCell(true);
      setEditCellError(null);
      await updateSheetCellApi(circleId, selectedSheet.id, editingCell.cellId, {
        cellValue: editingCell.value,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.autoSaved || (getUiExt(locale).saved), 'success');
      setEditingCell(null);
      void loadSheetDetail(selectedSheet.id, true);
    } catch (err: any) {
      setEditCellError(err?.message || t.collab.updateCellError);
    } finally {
      setIsSavingCell(false);
    }
  };

  const handleConfirmDeleteSheet = async () => {
    if (!selectedSheet || isDeletingSheet) return;
    try {
      setIsDeletingSheet(true);
      await deletePlanningSheetApi(circleId, selectedSheet.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSelectedSheet(null);
      showNotice(t.collab.planningSheetDeleted, 'success');
      void loadSheets();
    } catch (err: any) {
      showNotice(err?.message || t.collab.deleteSheetError, 'error');
    } finally {
      setIsDeletingSheet(false);
    }
  };

  const handleExecuteConfirm = async () => {
    if (!confirmModal || isConfirmBusy) return;
    setIsConfirmBusy(true);
    try {
      if (confirmModal.type === 'sheet') {
        await handleConfirmDeleteSheet();
      } else if (confirmModal.type === 'row' && confirmModal.id) {
        await handleDeleteRow(confirmModal.id);
      } else if (confirmModal.type === 'column' && confirmModal.id) {
        await handleDeleteColumn(confirmModal.id);
      }
      setConfirmModal(null);
    } catch {
      // errors already shown
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const handleShareToChat = async () => {
    if (!selectedSheet || isSharingSheet) return;
    try {
      setIsSharingSheet(true);
      await sharePlanningSheetApi(circleId, selectedSheet.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(t.collab.sharedSheetSuccess, 'success');
    } catch (err: any) {
      showNotice(err?.message || t.collab.shareSheetToChat, 'error');
    } finally {
      setIsSharingSheet(false);
    }
  };

  const renderNoticeBanner = () =>
    statusNotice ? (
      <View
        pointerEvents="box-none"
        style={[
          styles.noticeWrapper,
          { top: selectedSheet ? headerButtonTop + 48 : topClearance + 4 },
        ]}
      >
        <View
          style={[
            styles.noticeBanner,
            {
              backgroundColor: colors.surface,
              borderColor: statusNotice.type === 'success' ? colors.sage : MOBILE_PALETTE.dangerDark,
            },
          ]}
        >
          {statusNotice.type === 'success' ? (
            <Check size={14} color={colors.sage} />
          ) : (
            <X size={14} color={MOBILE_PALETTE.dangerDark} />
          )}
          <Text style={[styles.noticeText, { color: colors.text }]} numberOfLines={2}>
            {statusNotice.message}
          </Text>
          <TouchableOpacity
            onPress={() => setStatusNotice(null)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={t.common.close}
          >
            <X size={14} color={colors.subtle} />
          </TouchableOpacity>
        </View>
      </View>
    ) : null;

  // Helper for preset icons on mobile
  const renderPresetIcon = (iconName: string) => {
    switch (iconName) {
      case 'check-square':
        return <CheckSquare size={13} color={colors.primary} />;
      case 'activity':
        return <Activity size={13} color={colors.primary} />;
      case 'user':
        return <User size={13} color={colors.primary} />;
      case 'dollar-sign':
        return <Wallet size={13} color={colors.primary} />;
      case 'calendar':
        return <Calendar size={13} color={colors.primary} />;
      case 'file-text':
        return <FileText size={13} color={colors.primary} />;
      case 'tag':
        return <Tag size={13} color={colors.primary} />;
      default:
        return <Check size={13} color={colors.primary} />;
    }
  };

  // =========================================================================
  // VIEW: SHEET DETAIL (CARDS / TABLE VIEW)
  // =========================================================================
  if (selectedSheet) {
    const columns = selectedSheet.columns || [];
    const rows = selectedSheet.rows || [];

    return (
      <View style={[styles.container, { backgroundColor: colors.canvas }]}>
        {renderNoticeBanner()}

        <MobileUtilityHeader
          title={selectedSheet.title}
          top={headerButtonTop}
          onBack={() => {
            setConfirmModal(null);
            if (
              tripExpenseNavigation?.expenseSheetId === selectedSheet.id &&
              selectedSheet.templateType === 'expense'
            ) {
              const itinerary = sheets.find(
                (sheet) => sheet.id === tripExpenseNavigation.itineraryId,
              );
              setSelectedSheet(itinerary ?? null);
            } else {
              setSelectedSheet(null);
            }
          }}
          onTitlePress={() => {
            setRenameDraft(selectedSheet.title);
            setIsRenameSheetModalOpen(true);
          }}
          titleAccessibilityLabel={t.collab.renameSheet}
          titleAccessory={<Edit3 size={13} color={colors.subtle} />}
        >
          {selectedSheet.templateType === 'trip' ? (
            <MobilePill
              accessibilityLabel={t.collab.createTripFund}
              onPress={handleOpenOrCreateTripFund}
              disabled={isCreatingTripFund}
              variant="primary"
              style={{ paddingHorizontal: 8, gap: 3 }}
            >
              {isCreatingTripFund ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Wallet size={14} color={colors.onPrimary} />
              )}
              <Text style={{ color: colors.onPrimary, fontSize: 11, fontWeight: '700' }}>
                {t.collab.createTripFund}
              </Text>
            </MobilePill>
          ) : null}
          <MobilePill
            accessibilityLabel={t.collab.addColumn}
            onPress={handleOpenAddColModal}
            style={{ paddingHorizontal: 8, gap: 3 }}
          >
            <Plus size={14} color={colors.text} />
            <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
              {t.collab.addColumnShort}
            </Text>
          </MobilePill>
          <MobilePill
            accessibilityLabel={t.collab.addRow}
            onPress={handleAddRow}
            disabled={isAddingRow}
            style={{ paddingHorizontal: 8, gap: 3 }}
          >
            {isAddingRow ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <Plus size={14} color={colors.text} />
            )}
            <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
              {t.collab.addRowShort}
            </Text>
          </MobilePill>
          <MobileUtilityIconButton
            accessibilityLabel={t.collab.moreOptions}
            onPress={() => setIsActionsMenuOpen((open) => !open)}
            selected={isActionsMenuOpen}
          >
            <MoreVertical size={16} color={isActionsMenuOpen ? colors.onPrimary : colors.text} />
          </MobileUtilityIconButton>
        </MobileUtilityHeader>

        {isActionsMenuOpen && (
          <>
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setIsActionsMenuOpen(false)}
              style={styles.sheetActionsScrim}
              accessibilityLabel={t.common.close}
            />
            <View
              style={[
                styles.sheetActionsMenu,
                { top: headerButtonTop + 48, backgroundColor: colors.sheetBg, borderColor: colors.hairline },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setViewMode((prev) => (prev === 'cards' ? 'table' : 'cards'));
                  setIsActionsMenuOpen(false);
                }}
                style={styles.sheetActionItem}
              >
                {viewMode === 'cards' ? (
                  <Table size={16} color={colors.text} />
                ) : (
                  <LayoutGrid size={16} color={colors.text} />
                )}
                <Text style={[styles.sheetActionText, { color: colors.text }]}>
                  {viewMode === 'cards' ? t.collab.tableView : t.collab.cardView}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setIsActionsMenuOpen(false);
                  setEditingColumn(null);
                  setReturnToManageColumns(false);
                  setIsManageColumnsOpen(true);
                }}
                style={styles.sheetActionItem}
              >
                <Edit3 size={16} color={colors.text} />
                <Text style={[styles.sheetActionText, { color: colors.text }]}>
                  {t.collab.editColumnTitle}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  setIsActionsMenuOpen(false);
                  void handleShareToChat();
                }}
                disabled={isSharingSheet}
                style={styles.sheetActionItem}
              >
                {isSharingSheet ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Share2 size={16} color={colors.primary} />
                )}
                <Text style={[styles.sheetActionText, { color: colors.text }]}>
                  {t.collab.shareSheetToChat}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  setIsActionsMenuOpen(false);
                  setConfirmModal({
                    isOpen: true,
                    type: 'sheet',
                    title: t.collab.planningDeleteConfirmTitle,
                    description: t.collab.deleteSheetConfirm,
                  });
                }}
                style={styles.sheetActionItem}
              >
                <Trash2 size={16} color={colors.danger} />
                <Text style={[styles.sheetActionText, { color: colors.danger }]}>
                  {t.collab.deleteSheet}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* Content Area: Cards View (Default Mobile Ergonomics) */}
        {viewMode === 'cards' ? (
          <ScrollView
            style={styles.gridContainer}
            contentContainerStyle={{
              paddingTop: headerButtonTop + 54,
              paddingHorizontal: 14,
              paddingBottom: bottomClearance + (sheetSummary ? 110 : 54),
            }}
            showsVerticalScrollIndicator={false}
          >
            {rows.length === 0 ? (
              <View style={[styles.emptyNoticeCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                <Table size={28} color={colors.sage} />
                <Text style={[styles.emptyNoticeTitle, { color: colors.text }]}>
                  {t.collab.sheetEmptyRows}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleAddRow}
                  style={[styles.emptyAddRowBtn, { backgroundColor: colors.primary }]}
                >
                  <Plus size={14} color={colors.onPrimary} />
                  <Text style={[styles.emptyAddRowText, { color: colors.onPrimary }]}>
                    {t.collab.addRow}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              rows.map((row, rIdx) => {
                return (
                  <View
                    key={row.id}
                    style={[
                      styles.rowCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    {/* Row Card Header */}
                    <View style={styles.rowCardHeader}>
                      <View style={styles.rowCardBadge}>
                        <Text style={[styles.rowCardIndexText, { color: colors.subtle }]}>
                          #{rIdx + 1}
                        </Text>
                      </View>

                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`${t.collab.deleteRow} ${rIdx + 1}`}
                        onPress={() =>
                          setConfirmModal({
                            isOpen: true,
                            type: 'row',
                            id: row.id,
                            title: t.common.delete,
                            description: t.collab.deleteRowConfirm || (getUiExt(locale).areYouSureYouWant10),
                          })
                        }
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={styles.rowCardDeleteBtn}
                      >
                        <Trash2 size={14} color={colors.subtle} />
                      </TouchableOpacity>
                    </View>

                    {/* Columns rendered inside Card */}
                    <View style={styles.rowCardFields}>
                      {columns.map((col) => {
                        const cell = row.cells.find((c) => c.columnId === col.id);
                        const isMemberCol = isMemberColumn(col);
                        const colType = (col.columnType || (isMemberCol ? 'member' : 'text')) as SheetColumnType;
                        const memberCellLabel =
                          isMemberCol
                            ? getExpenseMemberLabel(
                                cell?.cellValue || '',
                                expenseMembers,
                                {
                                  allParticipants: t.collab.allParticipantsLabel,
                                  unassigned: t.collab.unassignedMember,
                                },
                                currentUserId,
                                selectedSheet?.templateType === 'expense' &&
                                  (isExpensePayerColumn(col) || isExpenseSplitColumn(col))
                                  ? activeExpenseParticipantIds
                                  : undefined,
                              )
                            : cell?.cellValue || t.collab.unassignedMember;

                        // Checkbox column
                        if (colType === 'checkbox') {
                          const isChecked = cell?.cellValue === 'true';
                          return (
                            <TouchableOpacity
                              key={col.id}
                              activeOpacity={0.7}
                              onPress={() => cell && handleToggleCheckbox(cell)}
                              onLongPress={() => {
                                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                openEditColumn(col, false);
                              }}
                              style={styles.rowCardCheckboxRow}
                            >
                              {isChecked ? (
                                <CheckSquare size={20} color={colors.primary} />
                              ) : (
                                <Square size={20} color={colors.subtle} />
                              )}
                              <Text
                                style={[
                                  styles.rowCardCheckboxLabel,
                                  {
                                    color: isChecked ? colors.subtle : colors.text,
                                    textDecorationLine: isChecked ? 'line-through' : 'none',
                                  },
                                ]}
                              >
                                {getColumnDisplayTitle(col)}
                              </Text>
                            </TouchableOpacity>
                          );
                        }

                        // Status column
                        if (colType === 'status') {
                          const status = cell?.cellValue || 'todo';
                          return (
                            <TouchableOpacity
                              key={col.id}
                              activeOpacity={0.7}
                              onPress={() => cell && handleCycleStatus(cell)}
                              onLongPress={() => {
                                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                openEditColumn(col, false);
                              }}
                              style={styles.rowCardStatusRow}
                            >
                              <Text style={[styles.rowCardFieldLabel, { color: colors.subtle }]}>
                                {getColumnDisplayTitle(col)}:
                              </Text>
                              <MobilePill
                                size="sm"
                                variant={
                                  status === 'done'
                                    ? 'success'
                                    : status === 'in_progress'
                                      ? 'warning'
                                      : 'muted'
                                }
                              >
                                {status === 'done'
                                  ? t.collab.completed
                                  : status === 'in_progress'
                                  ? t.collab.progress
                                  : t.collab.markUncompleted}
                              </MobilePill>
                            </TouchableOpacity>
                          );
                        }

                        // Member Assignee Column
                        const isCellFocused = Boolean(
                          cell && (editingCell?.cellId === cell.id || memberPickerCell?.cellId === cell.id),
                        );
                        const focusedCardRowStyle = isCellFocused
                          ? {
                              backgroundColor: `${colors.primary}14`,
                              borderRadius: 10,
                              paddingHorizontal: 8,
                              marginHorizontal: -8,
                              borderWidth: 1,
                              borderColor: `${colors.primary}66`,
                            }
                          : undefined;

                        if (isMemberCol) {
                          return (
                            <TouchableOpacity
                              key={col.id}
                              activeOpacity={0.7}
                              onPress={() =>
                                cell && openMemberPicker(cell.id, cell.cellValue || '', col)
                              }
                              onLongPress={() => {
                                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                openEditColumn(col, false);
                              }}
                              style={[styles.rowCardFieldRow, focusedCardRowStyle]}
                            >
                              <Text style={[styles.rowCardFieldLabel, { color: isCellFocused ? colors.primary : colors.subtle }]}>
                                {getColumnDisplayTitle(col)}:
                              </Text>
                              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}>
                                <View
                                  style={{
                                    width: 20,
                                    height: 20,
                                    borderRadius: 10,
                                    backgroundColor: colors.wash,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  <User size={12} color={colors.primary} />
                                </View>
                                <Text
                                  style={[
                                    styles.rowCardFieldValue,
                                    {
                                      flex: undefined,
                                      flexShrink: 1,
                                      color: isCellFocused
                                        ? colors.primary
                                        : memberCellLabel !== t.collab.unassignedMember
                                          ? colors.text
                                          : colors.subtle,
                                      fontWeight:
                                        isCellFocused || memberCellLabel !== t.collab.unassignedMember
                                          ? '700'
                                          : 'normal',
                                      fontStyle:
                                        memberCellLabel !== t.collab.unassignedMember
                                          ? 'normal'
                                          : 'italic',
                                    },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {memberCellLabel}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          );
                        }

                        // Currency Column
                        if (colType === 'currency') {
                          return (
                            <TouchableOpacity
                              key={col.id}
                              activeOpacity={0.7}
                              onPress={() =>
                                cell &&
                                setEditingCell({
                                  cellId: cell.id,
                                  columnTitle: getColumnDisplayTitle(col),
                                  columnType: 'currency',
                                  value: cell.cellValue || '',
                                })
                              }
                              onLongPress={() => {
                                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                openEditColumn(col, false);
                              }}
                              style={[styles.rowCardFieldRow, focusedCardRowStyle]}
                            >
                              <Text style={[styles.rowCardFieldLabel, { color: isCellFocused ? colors.primary : colors.subtle }]}>
                                {getColumnDisplayTitle(col)}:
                              </Text>
                              <Text style={[styles.rowCardCurrencyText, { color: colors.primary }]}>
                                {cell?.cellValue ? formatVnd(parseVnd(cell.cellValue)) : '0đ'}
                              </Text>
                            </TouchableOpacity>
                          );
                        }

                        // Text / Other columns
                        return (
                          <TouchableOpacity
                            key={col.id}
                            activeOpacity={0.7}
                            onPress={() =>
                              cell &&
                              setEditingCell({
                                cellId: cell.id,
                                columnTitle: getColumnDisplayTitle(col),
                                columnType: colType,
                                value: cell.cellValue || '',
                              })
                            }
                            onLongPress={() => {
                              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              openEditColumn(col, false);
                            }}
                            style={[styles.rowCardFieldRow, focusedCardRowStyle]}
                          >
                            <Text style={[styles.rowCardFieldLabel, { color: isCellFocused ? colors.primary : colors.subtle }]}>
                              {getColumnDisplayTitle(col)}:
                            </Text>
                            <Text
                              style={[
                                styles.rowCardFieldValue,
                                {
                                  color: isCellFocused
                                    ? colors.primary
                                    : cell?.cellValue
                                      ? colors.text
                                      : colors.subtle,
                                  fontWeight: isCellFocused ? '700' : 'normal',
                                  fontStyle: cell?.cellValue ? 'normal' : 'italic',
                                },
                              ]}
                            >
                              {cell?.cellValue || '—'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        ) : (
          /* Table Matrix View (Original spreadsheet grid) */
          <ScrollView
            style={styles.gridContainer}
            contentContainerStyle={{
              paddingTop: headerButtonTop + 54,
              paddingHorizontal: 14,
              paddingBottom: bottomClearance + (sheetSummary ? 110 : 54),
            }}
            showsVerticalScrollIndicator={false}
          >
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View style={[styles.table, { borderColor: colors.hairline, backgroundColor: colors.canvas }]}>
                {/* Header Row */}
                <View style={[styles.tableHeaderRow, { borderBottomColor: colors.hairline, backgroundColor: colors.surface }]}>
                  <View style={[styles.indexCell, { borderRightColor: colors.hairline }]}>
                    <Text style={[styles.indexCellText, { color: colors.subtle }]}>#</Text>
                  </View>
                  {columns.map((col) => {
                    return (
                      <TouchableOpacity
                        key={col.id}
                        activeOpacity={0.75}
                        onPress={() => {
                          setActiveDeleteRowId(null);
                          void Haptics.selectionAsync();
                          openEditColumn(col, false);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${t.collab.editColumn}: ${getColumnDisplayTitle(col)}`}
                        style={[styles.headerCell, { borderRightColor: colors.hairline }]}
                      >
                        <View style={styles.headerCellContent}>
                          <Text
                            style={[styles.headerCellText, { color: colors.text, flex: 1 }]}
                            numberOfLines={1}
                          >
                            {getColumnDisplayTitle(col)}
                          </Text>
                          <Edit3 size={12} color={colors.subtle} />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Data Rows */}
                {rows.length === 0 ? (
                  <View style={styles.emptyTableNotice}>
                    <Text style={[styles.emptyTableText, { color: colors.subtle }]}>
                      {t.collab.sheetEmptyRows}
                    </Text>
                  </View>
                ) : (
                  rows.map((row, rIdx) => (
                    <View
                      key={row.id}
                      style={[
                        styles.tableDataRow,
                        {
                          borderBottomColor: colors.hairline,
                          backgroundColor: rIdx % 2 === 0 ? colors.canvas : colors.surface,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => {
                          setActiveDeleteRowId((prev) => (prev === row.id ? null : row.id));
                        }}
                        style={[styles.indexCell, styles.rowIndexCell, { borderRightColor: colors.hairline }]}
                      >
                        {activeDeleteRowId === row.id ? (
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => {
                              setActiveDeleteRowId(null);
                              setConfirmModal({
                                isOpen: true,
                                type: 'row',
                                id: row.id,
                                title: t.collab.deleteRow,
                                description: t.collab.deleteRowConfirm,
                              });
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`${t.collab.deleteRow} ${rIdx + 1}`}
                            style={styles.tableDeleteButton}
                          >
                            <Trash2 size={15} color={colors.coral} />
                          </TouchableOpacity>
                        ) : (
                          <Text style={[styles.indexCellText, { color: colors.subtle }]}>{rIdx + 1}</Text>
                        )}
                      </TouchableOpacity>
                      {columns.map((col) => {
                        const cell = row.cells.find((c) => c.columnId === col.id);
                        const isMemberCol = isMemberColumn(col);
                        const colType = (col.columnType || (isMemberCol ? 'member' : 'text')) as SheetColumnType;
                        const memberCellLabel =
                          isMemberCol
                            ? getExpenseMemberLabel(
                                cell?.cellValue || '',
                                expenseMembers,
                                {
                                  allParticipants: t.collab.allParticipantsLabel,
                                  unassigned: t.collab.unassignedMember,
                                },
                                currentUserId,
                                selectedSheet?.templateType === 'expense' &&
                                  (isExpensePayerColumn(col) || isExpenseSplitColumn(col))
                                  ? activeExpenseParticipantIds
                                  : undefined,
                              )
                            : cell?.cellValue || t.collab.unassignedMember;

                        const isCellFocused = Boolean(
                          cell && (editingCell?.cellId === cell.id || memberPickerCell?.cellId === cell.id),
                        );

                        return (
                          <TouchableOpacity
                            key={col.id}
                            activeOpacity={0.65}
                            onPress={() => {
                              if (!cell) return;
                              if (colType === 'checkbox') {
                                void handleToggleCheckbox(cell);
                              } else if (colType === 'status') {
                                void handleCycleStatus(cell);
                              } else if (isMemberCol) {
                                openMemberPicker(cell.id, cell.cellValue || '', col);
                              } else {
                                setEditingCell({
                                  cellId: cell.id,
                                  columnTitle: getColumnDisplayTitle(col),
                                  columnType: colType,
                                  value: cell.cellValue || '',
                                });
                              }
                            }}
                            style={[
                              styles.dataCell,
                              { borderRightColor: colors.hairline },
                              isCellFocused && {
                                borderWidth: 2,
                                borderColor: colors.primary,
                                borderRightColor: colors.primary,
                                backgroundColor: `${colors.primary}14`,
                              },
                            ]}
                          >
                            {colType === 'checkbox' ? (
                              <View style={{ alignItems: 'center' }}>
                                {cell?.cellValue === 'true' ? (
                                  <CheckSquare size={16} color={colors.primary} />
                                ) : (
                                  <Square size={16} color={colors.subtle} />
                                )}
                              </View>
                            ) : isMemberCol ? (
                              <Text
                                style={[
                                  styles.dataCellText,
                                  {
                                    color: isCellFocused
                                      ? colors.primary
                                      : memberCellLabel !== t.collab.unassignedMember
                                        ? colors.text
                                        : colors.subtle,
                                    fontWeight:
                                      isCellFocused || memberCellLabel !== t.collab.unassignedMember
                                        ? '700'
                                        : 'normal',
                                  },
                                ]}
                                numberOfLines={1}
                              >
                                {memberCellLabel}
                              </Text>
                            ) : (
                              <Text
                                style={[
                                  styles.dataCellText,
                                  {
                                    color: isCellFocused
                                      ? colors.primary
                                      : cell?.cellValue
                                        ? colors.text
                                        : colors.subtle,
                                    fontWeight: isCellFocused ? '700' : 'normal',
                                    fontStyle: cell?.cellValue ? 'normal' : 'italic',
                                  },
                                ]}
                              >
                                {colType === 'currency'
                                  ? cell?.cellValue
                                    ? formatVnd(parseVnd(cell.cellValue))
                                    : '0đ'
                                  : cell?.cellValue || '—'}
                              </Text>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </ScrollView>
        )}

        {/* Floating Bottom Glass Summary Bar (Dynamic expense & split calculation) */}
        {sheetSummary && (() => {
          const showTotal =
            selectedSheet?.templateType === 'trip' ||
            selectedSheet?.templateType === 'expense' ||
            (sheetSummary.totalVnd || 0) > 0;
          const showPerPerson =
            selectedSheet?.templateType === 'expense' ||
            selectedSheet?.templateType === 'trip';
          const showProgress = (sheetSummary.totalCheckboxes || 0) > 0;
          const hasMetrics = showTotal || showPerPerson || showProgress;

          return (
            <View pointerEvents="box-none" style={[styles.summaryFooterWrapper, { bottom: bottomClearance }]}>
              <View
                style={[
                  styles.summaryFooterCard,
                  {
                    backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
                    borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
                  },
                ]}
              >
                {hasMetrics && (
                  <View style={styles.summaryFooterStats}>
                    {showTotal && (
                      <View style={styles.summaryStatItem}>
                        <Text style={[styles.summaryStatLabel, { color: colors.subtle }]}>
                          {selectedSheet?.templateType === 'trip'
                            ? t.collab.totalExpected
                            : t.collab.totalExpense}
                          :
                        </Text>
                        <Text style={[styles.summaryStatValue, { color: colors.primary }]}>
                          {formatVnd(sheetSummary.totalVnd || 0)}
                        </Text>
                      </View>
                    )}

                    {selectedSheet?.templateType === 'expense' && (
                      <View style={styles.summaryStatItem}>
                        <Text style={[styles.summaryStatLabel, { color: colors.subtle }]}>
                          {t.collab.perPerson}:
                        </Text>
                        <Text style={[styles.summaryStatValue, { color: colors.text }]}>
                          {formatVnd(sheetSummary.splitPerPerson || 0)}
                        </Text>
                      </View>
                    )}

                    {selectedSheet?.templateType === 'trip' && (
                      <View style={styles.summaryStatItem}>
                        <Text style={[styles.summaryStatLabel, { color: colors.subtle }]}>
                          {t.collab.perPerson}:
                        </Text>
                        <Text style={[styles.summaryStatValue, { color: colors.text }]}>
                          {formatVnd(tripExpectedPerPerson)}
                        </Text>
                      </View>
                    )}

                    {showProgress && (
                      <View style={styles.summaryStatItem}>
                        <View style={[styles.progressBarTrack, { backgroundColor: colors.hairline }]}>
                          <View
                            style={[
                              styles.progressBarFill,
                              {
                                width: `${sheetSummary.completionPercent || 0}%`,
                                backgroundColor: colors.primary,
                              },
                            ]}
                          />
                        </View>
                        <Text style={[styles.summaryProgressText, { color: colors.subtle }]}>
                          {sheetSummary.completedCheckboxes || 0}/{sheetSummary.totalCheckboxes || 0} ({sheetSummary.completionPercent || 0}%)
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                {selectedSheet && (
                  <View
                    style={[
                      styles.summaryFooterActions,
                      hasMetrics && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.hairline,
                        paddingTop: 8,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={openExpenseParticipantPicker}
                      accessibilityRole="button"
                      accessibilityLabel={t.collab.selectPlanningParticipants}
                      style={[
                        styles.summaryFooterAction,
                        {
                          flex: 1,
                          justifyContent: 'center',
                          borderColor: colors.hairline,
                          backgroundColor: colors.wash,
                        },
                      ]}
                    >
                      <Users size={14} color={colors.primary} />
                      <Text
                        numberOfLines={1}
                        style={[styles.summaryFooterActionText, { color: colors.text }]}
                      >
                        {t.collab.expenseParticipants} ({activeExpenseParticipantIds.length})
                      </Text>
                    </TouchableOpacity>

                    {selectedSheet.templateType === 'expense' && (
                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => openSettlementDetails(selectedSheet)}
                        accessibilityRole="button"
                        accessibilityLabel={t.collab.viewSettlementDetails}
                        style={[
                          styles.summaryFooterAction,
                          {
                            flex: 1,
                            justifyContent: 'center',
                            borderColor: colors.primary,
                            backgroundColor: colors.primary,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[styles.summaryFooterActionText, { color: colors.onPrimary }]}
                        >
                          {t.collab.viewSettlementDetails}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            </View>
          );
        })()}

        {/* Docked Floating Input Bar for Text / Currency Cells (Chat Composer Style) */}
        <Modal
          visible={!!editingCell}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setEditingCell(null)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1, justifyContent: 'flex-end' }}
          >
            <TouchableOpacity
              style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
              activeOpacity={1}
              onPress={() => setEditingCell(null)}
              accessibilityLabel={t.common.close}
            />
            <View
              pointerEvents="box-none"
              style={{
                paddingHorizontal: 14,
                paddingBottom: isKeyboardVisible ? 6 : (insets.bottom > 0 ? insets.bottom : 10),
              }}
            >
              <MobileInlineComposerBar
                value={editingCell?.value || ''}
                onChangeText={handleCellTextChange}
                placeholder={editingCell?.columnTitle || t.collab.editCellHint}
                autoFocus
                multiline={editingCell?.columnType !== 'currency'}
                scrollEnabled
                textAlignVertical="center"
                keyboardType={editingCell?.columnType === 'currency' ? 'numeric' : 'default'}
                selection={
                  isInitialCursorEnd
                    ? {
                        start: (editingCell?.value || '').length,
                        end: (editingCell?.value || '').length,
                      }
                    : undefined
                }
                onSelectionChange={() => {
                  if (isInitialCursorEnd) setIsInitialCursorEnd(false);
                }}
                onActionPress={handleSaveCellModal}
                isSubmitting={isSavingCell}
                spinnerColor={colors.onPrimary}
                actionButtonStyle={{
                  backgroundColor: colors.primary,
                  borderWidth: 0,
                }}
                actionIcon={<Check size={18} color={colors.onPrimary} />}
                actionAccessibilityLabel={t.common.save}
                isGlass={isGlass}
                isDark={isDark}
                colors={colors}
                errorText={editCellError}
              />
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Member picker (Canonical System MobileCenterPopupModal with selectItems) */}
        <MobileCenterPopupModal
          visible={!!memberPickerCell}
          title={
            memberPickerCell?.mode === 'multiple'
              ? memberPickerCell.multipleTitle
              : t.collab.selectMemberPrompt
          }
          closeLabel={t.common.cancel}
          onClose={() => setMemberPickerCell(null)}
          selectItems={
            memberPickerCell
              ? memberPickerCell.mode === 'multiple'
                ? [
                    {
                      id: '__split_all__',
                      label: t.collab.splitAllLabel,
                      selected:
                        activeExpenseParticipantIds.length > 0 &&
                        memberPickerCell.selectedMemberIds.length ===
                          activeExpenseParticipantIds.length &&
                        activeExpenseParticipantIds.every((memberId) =>
                          memberPickerCell.selectedMemberIds.includes(memberId),
                        ),
                      onPress: () =>
                        setMemberPickerCell({
                          ...memberPickerCell,
                          selectedMemberIds: activeExpenseParticipantIds,
                        }),
                    },
                    ...expenseMembers
                      .filter((member) => activeExpenseParticipantIds.includes(member.id))
                      .map((member) => ({
                        id: member.id,
                        label: member.displayName,
                        selected: memberPickerCell.selectedMemberIds.includes(member.id),
                        onPress: () => toggleMemberPickerSelection(member.id),
                      })),
                  ]
                : [
                    ...(!memberPickerCell.isPayer
                      ? [
                          {
                            id: '__all_members__',
                            label: t.collab.allMembersLabel,
                            selected: false,
                            onPress: () => handleSelectMember(t.collab.allMembersLabel),
                          },
                        ]
                      : []),
                    {
                      id: '__unassigned__',
                      label: t.collab.unassignedMember,
                      selected: false,
                      onPress: () => handleSelectMember(''),
                    },
                    ...expenseMembers
                      .filter(
                        (member) =>
                          memberPickerCell.availableMemberIds.includes(member.id),
                      )
                      .map((member) => ({
                        id: member.id,
                        label: member.displayName,
                        selected: memberPickerCell.selectedMemberIds.includes(member.id),
                        onPress: () => handleSelectMember(member.id),
                      })),
                  ]
              : []
          }
          footerRight={
            memberPickerCell?.mode === 'multiple' ? (
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={!memberPickerCell.selectedMemberIds.length}
                onPress={saveMemberPickerSelection}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 10,
                  backgroundColor: colors.primary,
                  opacity: !memberPickerCell.selectedMemberIds.length ? 0.5 : 1,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.onPrimary }}>
                  {t.common.save}
                </Text>
              </TouchableOpacity>
            ) : undefined
          }
        />

        <MobileUtilitySheetModal
          visible={isExpenseParticipantsOpen}
          heightPreset="half"
          title={t.collab.selectPlanningParticipants}
          submitLabel={t.common.save}
          onClose={() => setIsExpenseParticipantsOpen(false)}
          onSubmit={saveExpenseParticipants}
          isSubmitting={isSavingParticipants}
          submitDisabled={
            expenseMembers.length === 0 || participantDraftIds.length === 0
          }
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              borderWidth: 1,
              borderRadius: 16,
              overflow: 'hidden',
            }}
          >
                {isLoadingMembers && expenseMembers.length === 0 ? (
                  <View style={styles.memberPickerEmptyState}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={[styles.memberPickerStatusText, { color: colors.subtle }]}>
                      {t.collab.expenseMembersLoading}
                    </Text>
                  </View>
                ) : membersLoadError ? (
                  <View style={styles.memberPickerEmptyState}>
                    <Text style={[styles.memberPickerStatusText, { color: colors.coral }]}>
                      {membersLoadError}
                    </Text>
                    <TouchableOpacity
                      onPress={loadMembers}
                      accessibilityRole="button"
                      style={styles.memberPickerRetry}
                    >
                      <Text style={[styles.memberPickerRetryText, { color: colors.primary }]}>
                        {t.collab.retryExpenseMembers}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : expenseMembers.length === 0 ? (
                  <View style={styles.memberPickerEmptyState}>
                    <Text style={[styles.memberPickerStatusText, { color: colors.subtle }]}>
                      {t.collab.expenseMembersEmpty}
                    </Text>
                  </View>
                ) : (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() =>
                        setParticipantDraftIds(
                          expenseMembers.every((member) =>
                            participantDraftIds.includes(member.id),
                          )
                            ? []
                            : expenseMembers.map((member) => member.id),
                        )
                      }
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked: expenseMembers.every((member) =>
                          participantDraftIds.includes(member.id),
                        ),
                      }}
                      style={[
                        styles.memberPickerRow,
                        { borderBottomColor: colors.hairline, backgroundColor: colors.wash },
                      ]}
                    >
                      <Users size={18} color={colors.primary} />
                      <Text style={[styles.memberNameText, { color: colors.text, fontWeight: '700' }]}>
                        {t.collab.allParticipantsLabel}
                      </Text>
                      {expenseMembers.every((member) =>
                        participantDraftIds.includes(member.id),
                      ) ? (
                        <CheckSquare size={18} color={colors.primary} />
                      ) : (
                        <Square size={18} color={colors.subtle} />
                      )}
                    </TouchableOpacity>
                    {expenseMembers.map((member) => {
                      const isSelected = participantDraftIds.includes(member.id);
                      return (
                        <TouchableOpacity
                          key={member.id}
                          activeOpacity={0.7}
                          onPress={() =>
                            setParticipantDraftIds((current) =>
                              current.includes(member.id)
                                ? current.filter((id) => id !== member.id)
                                : [...current, member.id],
                            )
                          }
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isSelected }}
                          style={[styles.memberPickerRow, { borderBottomColor: colors.hairline }]}
                        >
                          {isSelected ? (
                            <CheckSquare size={18} color={colors.primary} />
                          ) : (
                            <Square size={18} color={colors.subtle} />
                          )}
                          <Text style={[styles.memberNameText, { color: colors.text }]}>
                            {member.displayName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </>
                )}
          </View>
        </MobileUtilitySheetModal>

        <MobileUtilitySheetModal
          visible={!!settlementSheet}
          heightPreset="half"
          title={t.collab.settlementTitle}
          submitLabel={t.common.close}
          onClose={closeSettlementDetails}
          onSubmit={closeSettlementDetails}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              borderWidth: 1,
              borderRadius: 16,
              padding: 16,
            }}
          >
            <Text style={[styles.inputLabel, { color: colors.subtle, marginBottom: 8 }]}>
              {t.collab.settlementDesc}
            </Text>
              {settlementEntries.length === 0 ? (
                <Text style={[styles.settlementEmptyText, { color: colors.subtle }]}>
                  {t.collab.settlementNoParticipants}
                </Text>
              ) : (
                <View style={{ gap: 12 }}>
                  {settlementEntries.map((entry) => {
                    const balanceColor =
                      entry.balance > 0
                        ? colors.success
                        : entry.balance < 0
                        ? colors.coral
                        : colors.subtle;
                    const balanceBg =
                      entry.balance > 0
                        ? 'rgba(16, 185, 129, 0.14)'
                        : entry.balance < 0
                        ? 'rgba(185, 28, 28, 0.14)'
                        : colors.wash;
                    return (
                      <View
                        key={entry.memberId}
                        style={{
                          backgroundColor: colors.canvas,
                          borderColor: colors.hairline,
                          borderWidth: StyleSheet.hairlineWidth,
                          borderRadius: 14,
                          padding: 12,
                          gap: 10,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <Text numberOfLines={1} style={[styles.settlementPersonName, { color: colors.text, flex: 1 }]}>
                            {entry.displayName}
                          </Text>
                          <View
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                              borderRadius: 999,
                              backgroundColor: balanceBg,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: balanceColor }}>
                              {entry.balance > 0 ? `+${formatVnd(entry.balance)}` : formatVnd(entry.balance)}
                            </Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          <View
                            style={{
                              flex: 1,
                              backgroundColor: colors.surface,
                              borderRadius: 10,
                              padding: 8,
                            }}
                          >
                            <Text style={[styles.settlementColumnLabel, { color: colors.subtle }]}>
                              {t.collab.settlementPaid}
                            </Text>
                            <Text style={[styles.settlementValue, { color: colors.text, marginTop: 2 }]}>
                              {formatVnd(entry.paid)}
                            </Text>
                          </View>
                          <View
                            style={{
                              flex: 1,
                              backgroundColor: colors.surface,
                              borderRadius: 10,
                              padding: 8,
                            }}
                          >
                            <Text style={[styles.settlementColumnLabel, { color: colors.subtle }]}>
                              {t.collab.settlementShare}
                            </Text>
                            <Text style={[styles.settlementValue, { color: colors.text, marginTop: 2 }]}>
                              {formatVnd(entry.share)}
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.settlementNotes, { backgroundColor: colors.surface, marginTop: 0 }]}>
                          <Text style={[styles.settlementColumnLabel, { color: colors.subtle }]}>
                            {t.collab.settlementNotes}
                          </Text>
                          <TextInput
                            accessibilityLabel={`${t.collab.settlementNotes}: ${entry.displayName}`}
                            value={settlementNotesDraft[entry.memberId] ?? entry.notes}
                            onChangeText={(text) => updateSettlementNote(entry.memberId, text)}
                            multiline
                            textAlignVertical="top"
                            style={[
                              styles.settlementNoteInput,
                              { color: colors.text, borderColor: colors.hairline },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
              {isSavingSettlementNotes || settlementNotesSaveError || settlementNotesSaved ? (
                <Text
                  accessibilityRole={settlementNotesSaveError ? 'alert' : 'text'}
                  style={[
                    styles.settlementSaveStatus,
                    {
                      color: settlementNotesSaveError ? colors.coral : colors.subtle,
                    },
                  ]}
                >
                  {settlementNotesSaveError ||
                    (isSavingSettlementNotes ? t.common.loading : t.collab.autoSaved)}
                </Text>
              ) : null}
          </View>
        </MobileUtilitySheetModal>

        {/* Modal: Rename Sheet Title (CRUD Sheet Update) */}
        <MobileUtilitySheetModal
          visible={isRenameSheetModalOpen}
          heightPreset="half"
          title={t.collab.renameSheet || (getUiExt(locale).renamePlanningSheet)}
          submitLabel={t.common.save}
          onClose={() => setIsRenameSheetModalOpen(false)}
          onSubmit={handleSaveRenameSheet}
          isSubmitting={isRenaming}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              borderWidth: 1,
              borderRadius: 16,
              padding: 16,
            }}
          >
            <Text style={[styles.inputLabel, { color: colors.subtle }]}>
              {t.collab.sheetTitlePlaceholder}
            </Text>
            <TextInput
              value={renameDraft}
              onChangeText={setRenameDraft}
              autoFocus
              placeholderTextColor={colors.subtle}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.hairline,
                  backgroundColor: colors.canvas,
                },
              ]}
            />
          </View>
        </MobileUtilitySheetModal>

        {/* Modal: Add Column with Preset Choices (Apple Sheet) */}
        <MobileUtilitySheetModal
          visible={isAddColumnModalOpen}
          title={t.collab.addColumn}
          submitLabel={t.collab.addColumn}
          onClose={() => setIsAddColumnModalOpen(false)}
          onSubmit={handleAddColumn}
          isSubmitting={isAddingCol}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              borderWidth: 1,
              borderRadius: 16,
              padding: 16,
            }}
          >
            {/* Preset Column Choices Grid */}
            <Text style={[styles.inputLabel, { color: colors.subtle, marginBottom: 8 }]}>
              {t.collab.presetColumnsLabel || (getUiExt(locale).presetColumns)}
            </Text>
            <View style={styles.presetGrid}>
              {PRESET_COLUMNS.map((preset) => {
                const isSelected = selectedPresetId === preset.id;
                const presetLabel = locale === 'vi' ? preset.defaultTitle : preset.enTitle;
                return (
                  <TouchableOpacity
                    key={preset.id}
                    activeOpacity={0.7}
                    onPress={() => handleSelectPreset(preset)}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: isSelected
                          ? isDark
                            ? 'rgba(16,185,129,0.2)'
                            : 'rgba(16,185,129,0.1)'
                          : colors.canvas,
                        borderColor: isSelected ? colors.primary : colors.hairline,
                      },
                    ]}
                  >
                    {renderPresetIcon(preset.iconName)}
                    <Text
                      style={[
                        styles.presetChipText,
                        {
                          color: isSelected ? colors.primary : colors.text,
                          fontWeight: isSelected ? '700' : '500',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {presetLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.inputLabel, { color: colors.subtle, marginTop: 12 }]}>
              {t.collab.newColumnTitlePrompt}
            </Text>
            <TextInput
              value={newColumnTitle}
              onChangeText={setNewColumnTitle}
              placeholder={t.collab.columnTitlePlaceholder}
              placeholderTextColor={colors.subtle}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.hairline,
                  backgroundColor: colors.canvas,
                },
              ]}
            />

            {addColError && (
              <Text style={[styles.inlineErrorText, { color: MOBILE_PALETTE.dangerDark }]}>
                {addColError}
              </Text>
            )}
          </View>
        </MobileUtilitySheetModal>

        {/* Unified Column Management & Edit Sheet (Reuses MobileUtilitySheetModal) */}
        <MobileUtilitySheetModal
          visible={isManageColumnsOpen || !!editingColumn}
          heightPreset={editingColumn ? 'half' : 'full'}
          title={editingColumn ? t.collab.editColumnTitle : t.collab.createSheetColumnsLabel}
          submitLabel={editingColumn ? t.common.save : undefined}
          submitDisabled={editingColumn ? !editingColumn.title.trim() || isRenamingColumn : false}
          onClose={() => {
            if (editingColumn && returnToManageColumns) {
              setEditingColumn(null);
              setEditColError(null);
              setReturnToManageColumns(false);
            } else {
              setEditingColumn(null);
              setEditColError(null);
              setIsManageColumnsOpen(false);
              setReturnToManageColumns(false);
            }
          }}
          onSubmit={editingColumn ? handleSaveRenameColumn : undefined}
          isSubmitting={isRenamingColumn}
        >
          {editingColumn ? (
            (() => {
              const editingColIdx = columns.findIndex((c) => c.id === editingColumn.id);
              const currentCol = editingColIdx >= 0 ? columns[editingColIdx] : undefined;
              const canMoveLeft = editingColIdx > 0 && !isReorderingColumn;
              const canMoveRight =
                editingColIdx >= 0 &&
                editingColIdx < columns.length - 1 &&
                !isReorderingColumn;

              return (
                <View style={{ gap: 14 }}>
                  <View
                    style={[
                      styles.columnSheetCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <Text style={[styles.inputLabel, { color: colors.subtle }]}>
                      {t.collab.newColumnTitlePrompt}
                    </Text>
                    <TextInput
                      value={editingColumn.title}
                      onChangeText={(text) => {
                        if (editColError) setEditColError(null);
                        setEditingColumn((prev) => (prev ? { ...prev, title: text } : null));
                      }}
                      placeholder={t.collab.columnTitlePlaceholder}
                      placeholderTextColor={colors.subtle}
                      style={[
                        styles.input,
                        {
                          color: colors.text,
                          borderColor: colors.hairline,
                          backgroundColor: colors.canvas,
                        },
                      ]}
                    />

                    <Text style={[styles.inputLabel, { color: colors.subtle, marginTop: 14 }]}>
                      {getUiExt(locale).columnDataType}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 6 }}
                    >
                      {SHEET_COLUMN_TYPES.map((typeValue) => {
                        const isTypeSelected = editingColumn.type === typeValue;
                        return (
                          <TouchableOpacity
                            key={typeValue}
                            activeOpacity={0.7}
                            onPress={() => {
                              void Haptics.selectionAsync();
                              setEditingColumn((prev) =>
                                prev ? { ...prev, type: typeValue } : null,
                              );
                            }}
                            style={[
                              styles.columnTypeChip,
                              {
                                borderColor: isTypeSelected ? colors.primary : colors.hairline,
                                backgroundColor: isTypeSelected ? colors.wash : colors.canvas,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.columnTypeChipText,
                                {
                                  fontWeight: isTypeSelected ? '700' : '500',
                                  color: isTypeSelected ? colors.primary : colors.subtle,
                                },
                              ]}
                            >
                              {getColumnTypeLabel(typeValue)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {editColError && (
                      <Text style={[styles.inlineErrorText, { color: colors.danger }]}>
                        {editColError}
                      </Text>
                    )}
                  </View>

                  {/* Reorder & Delete Column Actions */}
                  {currentCol && (
                    <View
                      style={[
                        styles.columnActionsCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.hairline,
                        },
                      ]}
                    >
                      <View style={styles.columnMoveRow}>
                        <TouchableOpacity
                          activeOpacity={0.75}
                          disabled={!canMoveLeft}
                          onPress={() => handleMoveColumn(currentCol.id, -1)}
                          accessibilityRole="button"
                          accessibilityLabel={t.collab.moveColumnLeft}
                          style={[
                            styles.columnMoveBtn,
                            {
                              borderColor: colors.hairline,
                              backgroundColor: colors.canvas,
                              opacity: canMoveLeft ? 1 : 0.4,
                            },
                          ]}
                        >
                          <ChevronLeft size={16} color={colors.text} />
                          <Text
                            style={[styles.columnMoveBtnText, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {t.collab.moveColumnLeft}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={0.75}
                          disabled={!canMoveRight}
                          onPress={() => handleMoveColumn(currentCol.id, 1)}
                          accessibilityRole="button"
                          accessibilityLabel={t.collab.moveColumnRight}
                          style={[
                            styles.columnMoveBtn,
                            {
                              borderColor: colors.hairline,
                              backgroundColor: colors.canvas,
                              opacity: canMoveRight ? 1 : 0.4,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.columnMoveBtnText, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {t.collab.moveColumnRight}
                          </Text>
                          <ChevronRight size={16} color={colors.text} />
                        </TouchableOpacity>
                      </View>

                      <View
                        style={[
                          styles.columnActionDivider,
                          { backgroundColor: colors.hairline },
                        ]}
                      />

                      <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => requestDeleteColumn(currentCol, true)}
                        accessibilityRole="button"
                        accessibilityLabel={`${t.collab.deleteColumn}: ${getColumnDisplayTitle(currentCol)}`}
                        style={styles.columnDeleteActionRow}
                      >
                        <Trash2 size={16} color={colors.danger} />
                        <Text style={[styles.columnDeleteActionText, { color: colors.danger }]}>
                          {t.collab.deleteColumn}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })()
          ) : (
            <View
              style={[
                styles.columnActionsCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              {columns.map((col, colIdx) => {
                const colType = (col.columnType ||
                  (isMemberColumn(col) ? 'member' : 'text')) as SheetColumnType;
                const canMoveUp = colIdx > 0 && !isReorderingColumn;
                const canMoveDown = colIdx < columns.length - 1 && !isReorderingColumn;
                return (
                  <React.Fragment key={col.id}>
                    {colIdx > 0 && (
                      <View
                        style={[
                          styles.columnListDivider,
                          { backgroundColor: colors.hairline },
                        ]}
                      />
                    )}
                    <View style={styles.columnManageRow}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => openEditColumn(col, true)}
                        accessibilityRole="button"
                        accessibilityLabel={`${t.collab.editColumn}: ${getColumnDisplayTitle(col)}`}
                        style={styles.columnManageInfo}
                      >
                        <Text
                          style={[styles.columnManageTitle, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {getColumnDisplayTitle(col)}
                        </Text>
                        <Text
                          style={[styles.columnManageType, { color: colors.subtle }]}
                          numberOfLines={1}
                        >
                          {getColumnTypeLabel(colType)}
                        </Text>
                      </TouchableOpacity>

                      <View style={styles.columnManageActions}>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          disabled={!canMoveUp}
                          onPress={() => handleMoveColumn(col.id, -1)}
                          accessibilityRole="button"
                          accessibilityLabel={t.collab.moveColumnUp}
                          style={[
                            styles.columnManageIconBtn,
                            { opacity: canMoveUp ? 1 : 0.3 },
                          ]}
                        >
                          <ChevronUp size={16} color={colors.subtle} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          disabled={!canMoveDown}
                          onPress={() => handleMoveColumn(col.id, 1)}
                          accessibilityRole="button"
                          accessibilityLabel={t.collab.moveColumnDown}
                          style={[
                            styles.columnManageIconBtn,
                            { opacity: canMoveDown ? 1 : 0.3 },
                          ]}
                        >
                          <ChevronDown size={16} color={colors.subtle} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => openEditColumn(col, true)}
                          accessibilityRole="button"
                          accessibilityLabel={`${t.collab.editColumn}: ${getColumnDisplayTitle(col)}`}
                          style={styles.columnManageIconBtn}
                        >
                          <Edit3 size={15} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => requestDeleteColumn(col, true)}
                          accessibilityRole="button"
                          accessibilityLabel={`${t.collab.deleteColumn}: ${getColumnDisplayTitle(col)}`}
                          style={styles.columnManageIconBtn}
                        >
                          <Trash2 size={15} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </React.Fragment>
                );
              })}

              <View
                style={[styles.columnActionDivider, { backgroundColor: colors.hairline }]}
              />
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setIsManageColumnsOpen(false);
                  if (deferredModalTimerRef.current) clearTimeout(deferredModalTimerRef.current);
                  deferredModalTimerRef.current = setTimeout(() => {
                    handleOpenAddColModal();
                  }, 220);
                }}
                style={styles.appleAddColumnRow}
              >
                <Plus size={16} color={colors.primary} />
                <Text style={[styles.appleAddColumnText, { color: colors.primary }]}>
                  {t.collab.addColumn}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </MobileUtilitySheetModal>

        <MobileConfirmModal
          visible={!!confirmModal?.isOpen}
          onClose={() => setConfirmModal(null)}
          onConfirm={handleExecuteConfirm}
          title={confirmModal?.title || ''}
          description={confirmModal?.description}
          confirmLabel={t.common.delete}
          variant="danger"
          isLoading={isConfirmBusy || isDeletingSheet}
        />
      </View>
    );
  }

  // =========================================================================
  // VIEW: LIST OF PLANNING SHEETS
  // =========================================================================
  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {renderNoticeBanner()}

      <MobileUtilityHeader
        title={t.collab.planningTitle}
        onBack={onBack}
        top={headerButtonTop}
      />

      {/* Sheet List (scroll-under) */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingTop: headerButtonTop + 50,
          paddingHorizontal: 16,
          paddingBottom: bottomClearance + 64,
        }}
        showsVerticalScrollIndicator={false}
      >

        {isLoading ? (
          <MobileLoadingIndicator label={t.common.loading} style={styles.loadingContainer} />
        ) : sheets.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            <FileSpreadsheet size={40} color={colors.sage} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t.collab.sheetEmptyTitle}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.subtle }]}>
              {t.collab.sheetEmptyDesc}
            </Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleOpenCreateModal}
              style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
            >
              <Plus size={15} color={colors.onPrimary} />
              <Text style={[styles.emptyBtnText, { color: colors.onPrimary }]}>
                {t.collab.createFirstSheet}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.sheetList}>
            {sheets.map((sheet) => {
              const selectedParticipantIds = new Set(
                getExpenseParticipantIds(sheet.metadata, expenseMembers),
              );
              const sheetParticipants = members.filter((member) =>
                selectedParticipantIds.has(member.userId),
              );
              const participantCountLabel = t.collab.planningParticipantCount.replace(
                '{count}',
                String(sheetParticipants.length),
              );

              return (
                <TouchableOpacity
                  key={sheet.id}
                  activeOpacity={0.75}
                  onPress={() => setSelectedSheet(sheet)}
                  style={[
                    styles.sheetCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.hairline,
                    },
                  ]}
                >
                  <Text style={[styles.sheetCardTitle, { color: colors.text }]} numberOfLines={1}>
                    {sheet.title}
                  </Text>

                  {sheetParticipants.length > 0 && (
                    <View
                      accessible
                      accessibilityLabel={participantCountLabel}
                      style={styles.sheetParticipantsRow}
                    >
                      <View style={styles.sheetParticipantAvatars}>
                        {sheetParticipants.slice(0, 4).map((member, index) => {
                          const displayName =
                            member.nickname ||
                            member.user?.profile?.displayName ||
                            member.user?.username ||
                            t.collab.memberDefault;
                          const avatarUrl = member.user?.profile?.avatarUrl;

                          return (
                            <Avatar
                              key={member.userId}
                              name={displayName}
                              src={avatarUrl}
                              size={26}
                              style={[
                                styles.sheetParticipantAvatar,
                                {
                                  borderColor: colors.surface,
                                  marginLeft: index === 0 ? 0 : -7,
                                },
                              ]}
                            />
                          );
                        })}
                      </View>
                      <Text style={[styles.sheetParticipantCount, { color: colors.subtle }]}>
                        {participantCountLabel}
                      </Text>
                    </View>
                  )}

                  <View style={[styles.sheetCardFooter, { borderTopColor: colors.hairline }]}>
                    <Text style={[styles.sheetCreator, { color: colors.subtle }]}>
                      {sheet.creator?.user?.profile?.displayName || t.collab.memberDefault}
                    </Text>
                    <Text style={[styles.sheetDate, { color: colors.subtle }]}>
                      {new Date(sheet.createdAt).toLocaleDateString(dateLocale)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      <MobileUtilityFab
        label={t.collab.createSheet}
        onPress={handleOpenCreateModal}
        bottom={bottomClearance}
      />

      {/* Modal: Create Sheet with Template Picker (Apple Settings Grouped Sheet) */}
      <MobileUtilitySheetModal
        visible={isCreateModalOpen}
        title={t.collab.createSheet}
        submitLabel={t.common.create}
        onClose={() => {
          setCreateError(null);
          setIsCreateModalOpen(false);
        }}
        onSubmit={handleCreateSheet}
        isSubmitting={isCreating}
      >
        {createError && (
          <View
            style={[
              styles.createErrorBanner,
              {
                backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.dangerBorder,
                borderColor: isDark ? 'rgba(185, 28, 28, 0.3)' : MOBILE_PALETTE.token_FCA5A5,
              },
            ]}
          >
            <AlertCircle size={15} color={colors.danger} />
            <Text style={[styles.createErrorBannerText, { color: colors.danger }]}>
              {createError}
            </Text>
          </View>
        )}

        {/* Template selector pills */}
        <View style={styles.createTemplatesSection}>
          <Text style={[styles.createSectionLabel, { color: colors.subtle }]}>
            {t.collab.selectTemplate}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.templatePickerGrid}
          >
            {SELECTABLE_PLANNING_TEMPLATE_TYPES.map(
              (tpl) => {
                const isSelected = selectedTemplate === tpl;
                const label =
                  tpl === 'expense'
                    ? t.collab.templateExpenseTitle
                    : tpl === 'packing'
                    ? t.collab.templatePackingTitle
                    : tpl === 'trip'
                    ? t.collab.templateTripTitle
                    : t.collab.templateTaskTitle;

                return (
                  <TouchableOpacity
                    key={tpl}
                    activeOpacity={0.7}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      if (createError) setCreateError(null);
                      const currentTitle = newTitle.trim();
                      if (isSelected) {
                        setSelectedTemplate('custom');
                        if (currentTitle === getTemplateDefaultTitle(tpl)) {
                          setNewTitle('');
                        }
                        return;
                      }
                      setSelectedTemplate(tpl);
                      if (
                        !currentTitle ||
                        currentTitle === getTemplateDefaultTitle(selectedTemplate)
                      ) {
                        setNewTitle(getTemplateDefaultTitle(tpl));
                      }
                    }}
                    style={[
                      styles.templatePill,
                      {
                        backgroundColor: isSelected
                          ? isDark
                            ? 'rgba(16,185,129,0.2)'
                            : 'rgba(16,185,129,0.1)'
                          : isDark
                          ? colors.surface
                          : MOBILE_PALETTE.white,
                        borderColor: isSelected ? colors.primary : colors.hairline,
                        borderWidth: isSelected ? 1.5 : StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.templatePillText,
                        {
                          color: isSelected ? colors.primary : colors.text,
                          fontWeight: isSelected ? '700' : '600',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              },
            )}
          </ScrollView>
        </View>

        {/* Group 1: Sheet Title (Apple Settings style) */}
        <View style={[styles.appleCreateCard, isDark && { backgroundColor: colors.surface }]}>
          <TextInput
            value={newTitle}
            onChangeText={(val) => {
              if (createError) setCreateError(null);
              setNewTitle(val);
            }}
            placeholder={
              selectedTemplate === 'custom'
                ? t.collab.sheetTitlePlaceholder
                : getTemplateDefaultTitle(selectedTemplate) || t.collab.sheetTitlePlaceholder
            }
            placeholderTextColor={MOBILE_PALETTE.textIosMuted}
            style={[styles.appleCreateTitleInput, isDark && { color: colors.text }]}
          />
        </View>

        {/* Group 2: Column builder (Apple Settings grouped rows) */}
        <View style={[styles.appleCreateCard, isDark && { backgroundColor: colors.surface }]}>
          <View style={styles.appleCreateHeaderRow}>
            <Text style={[styles.appleCreateHeaderLabel, { color: colors.subtle }]}>
              {t.collab.createSheetColumnsLabel}
            </Text>
          </View>

          {draftColumns.map((col, idx) => (
            <React.Fragment key={idx}>
              <View style={[styles.appleHairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
              <View style={styles.appleColumnBlock}>
                <View style={styles.appleColumnInputRow}>
                  <TextInput
                    value={col.title}
                    placeholder={t.collab.columnNamePlaceholder}
                    placeholderTextColor={MOBILE_PALETTE.textIosMuted}
                    onChangeText={(text) => {
                      if (createError) setCreateError(null);
                      setColumnsDirty(true);
                      setDraftColumns((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, title: text } : c)),
                      );
                    }}
                    style={[styles.appleColumnInput, isDark && { color: colors.text }]}
                  />
                  <TouchableOpacity
                    disabled={idx === 0}
                    accessibilityLabel={t.collab.moveColumnUp}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setColumnsDirty(true);
                      setDraftColumns((prev) => {
                        const next = [...prev];
                        [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                        return next;
                      });
                    }}
                    style={{ opacity: idx === 0 ? 0.3 : 1, padding: 6 }}
                  >
                    <ChevronUp size={16} color={colors.subtle} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={idx === draftColumns.length - 1}
                    accessibilityLabel={t.collab.moveColumnDown}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setColumnsDirty(true);
                      setDraftColumns((prev) => {
                        const next = [...prev];
                        [next[idx + 1], next[idx]] = [next[idx]!, next[idx + 1]!];
                        return next;
                      });
                    }}
                    style={{ opacity: idx === draftColumns.length - 1 ? 0.3 : 1, padding: 6 }}
                  >
                    <ChevronDown size={16} color={colors.subtle} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={draftColumns.length <= 1}
                    accessibilityLabel={t.common.delete}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setColumnsDirty(true);
                      setDraftColumns((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    style={{ opacity: draftColumns.length <= 1 ? 0.3 : 1, padding: 6 }}
                  >
                    <Trash2 size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: 4 }}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {SHEET_COLUMN_TYPES.map((typeValue) => {
                    const label = getColumnTypeLabel(typeValue);
                    const isTypeSelected = col.type === typeValue;
                    return (
                      <TouchableOpacity
                        key={typeValue}
                        activeOpacity={0.7}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setColumnsDirty(true);
                          setDraftColumns((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, type: typeValue } : c)),
                          );
                        }}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: isTypeSelected ? colors.primary : colors.hairline,
                          backgroundColor: isTypeSelected ? colors.wash : colors.canvas,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: isTypeSelected ? '700' : '500',
                            color: isTypeSelected ? colors.primary : colors.subtle,
                          }}
                        >
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </React.Fragment>
          ))}

          <View style={[styles.appleHairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              void Haptics.selectionAsync();
              setColumnsDirty(true);
              setDraftColumns((prev) => [...prev, { title: '', type: 'text' as SheetColumnType }]);
            }}
            style={styles.appleAddColumnRow}
          >
            <Plus size={16} color={colors.primary} />
            <Text style={[styles.appleAddColumnText, { color: colors.primary }]}>
              {t.collab.addColumnDraft}
            </Text>
          </TouchableOpacity>
        </View>
      </MobileUtilitySheetModal>

      {/* Shared Mobile Confirmation Modal */}
      <MobileConfirmModal
        visible={!!confirmModal?.isOpen}
        onClose={() => setConfirmModal(null)}
        onConfirm={handleExecuteConfirm}
        title={confirmModal?.title || ''}
        description={confirmModal?.description}
        confirmLabel={t.common.delete}
        variant="danger"
        isLoading={isConfirmBusy || isDeletingSheet}
      />
    </View>
  );
};

const createStyles = (colors: ColorTheme, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    sheetActionsScrim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 50,
    },
    sheetActionsMenu: {
      position: 'absolute',
      right: 14,
      zIndex: 60,
      width: 220,
      padding: 6,
      borderRadius: 16,
      borderWidth: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.14,
      shadowRadius: 12,
      elevation: 8,
    },
    sheetActionItem: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 11,
      borderRadius: 11,
    },
    sheetActionText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
    },
    noticeWrapper: {
      position: 'absolute',
      left: 16,
      right: 16,
      zIndex: 50,
      alignItems: 'center',
    },
    noticeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      width: '100%',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 6,
      elevation: 3,
    },
    noticeText: {
      fontSize: 12,
      fontWeight: '600',
      flex: 1,
    },
    headingTitle: {
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    headingSubtitle: {
      fontSize: 13,
      marginTop: 4,
      marginBottom: 20,
    },
    loadingContainer: {
      paddingVertical: 40,
      alignItems: 'center',
    },
    emptyCard: {
      borderWidth: 1,
      borderRadius: 16,
      padding: 24,
      alignItems: 'center',
      marginTop: 20,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '700',
      marginTop: 12,
    },
    emptyDesc: {
      fontSize: 12,
      textAlign: 'center',
      marginTop: 6,
      marginBottom: 16,
      lineHeight: 18,
    },
    emptyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 999,
    },
    emptyBtnText: {
      fontSize: 13,
      fontWeight: '700',
    },
    sheetList: {
      gap: 12,
    },
    sheetCard: {
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      gap: 10,
    },
    sheetCardTitle: {
      fontSize: 15,
      fontWeight: '700',
    },
    sheetParticipantsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
      marginBottom: 2,
    },
    sheetParticipantAvatars: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    sheetParticipantAvatar: {
      borderWidth: 2,
    },
    sheetParticipantCount: {
      fontSize: 11,
      fontWeight: '500',
    },
    sheetCardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderTopWidth: StyleSheet.hairlineWidth,
      marginTop: 10,
      paddingTop: 8,
    },
    sheetCreator: {
      fontSize: 11,
    },
    sheetDate: {
      fontSize: 11,
    },
    fab: {
      position: 'absolute',
      right: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 18,
      height: 44,
      borderRadius: 999,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.35 : 0.22,
      shadowRadius: 8,
      elevation: 4,
      zIndex: 20,
    },
    fabText: {
      fontSize: 13,
      fontWeight: '700',
    },
    gridContainer: {
      flex: 1,
    },
    // Row Card Styles
    rowCard: {
      borderWidth: 1,
      borderRadius: webUserRadius.surface,
      padding: 12,
      marginBottom: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 1,
    },
    rowCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    rowCardBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    rowCardIndexText: {
      fontSize: 11,
      fontWeight: '700',
    },
    rowCardDeleteBtn: {
      minWidth: 44,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowCardDeleteConfirm: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    rowCardDeleteConfirmBtn: {
      backgroundColor: MOBILE_PALETTE.dangerDark,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    rowCardDeleteConfirmText: {
      color: MOBILE_PALETTE.white,
      fontSize: 10,
      fontWeight: '700',
    },
    rowCardCancelBtn: {
      paddingHorizontal: 6,
      paddingVertical: 3,
    },
    rowCardCancelText: {
      fontSize: 10,
      fontWeight: '600',
    },
    rowCardFields: {
      gap: 6,
    },
    rowCardCheckboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 4,
    },
    rowCardCheckboxLabel: {
      fontSize: 14,
      fontWeight: '600',
      flex: 1,
    },
    rowCardStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 3,
    },
    rowCardFieldRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      paddingVertical: 4,
      gap: 8,
    },
    rowCardFieldLabel: {
      fontSize: 12,
      fontWeight: '600',
    },
    rowCardFieldValue: {
      fontSize: 13,
      flex: 1,
      textAlign: 'right',
    },
    rowCardCurrencyText: {
      fontSize: 14,
      fontWeight: '700',
    },
    emptyNoticeCard: {
      borderWidth: 1,
      borderRadius: webUserRadius.surface,
      padding: 24,
      alignItems: 'center',
      marginTop: 20,
    },
    emptyNoticeTitle: {
      fontSize: 14,
      fontWeight: '600',
      marginTop: 10,
      marginBottom: 12,
    },
    emptyAddRowBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
    },
    emptyAddRowText: {
      fontSize: 12,
      fontWeight: '700',
    },
    // Summary Footer Card
    summaryFooterWrapper: {
      position: 'absolute',
      left: 14,
      right: 14,
      zIndex: 25,
    },
    summaryFooterCard: {
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.12,
      shadowRadius: 8,
      elevation: 4,
    },
    summaryFooterStats: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
      flexWrap: 'wrap',
    },
    summaryFooterActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    summaryFooterAction: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
    },
    summaryFooterActionText: {
      fontSize: 12,
      fontWeight: '700',
    },
    summaryStatItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    summaryStatLabel: {
      fontSize: 11,
      fontWeight: '600',
    },
    summaryStatValue: {
      fontSize: 13,
      fontWeight: '800',
    },
    progressBarTrack: {
      width: 50,
      height: 5,
      borderRadius: 999,
      overflow: 'hidden',
    },
    progressBarFill: {
      height: '100%',
      borderRadius: 999,
    },
    summaryProgressText: {
      fontSize: 11,
      fontWeight: '600',
    },
    // Table Grid
    table: {
      borderWidth: 1,
      borderRadius: webUserRadius.button,
      overflow: 'hidden',
    },
    headerCellContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    tableDeleteButton: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    rowIndexCell: {
      flexDirection: 'row',
      gap: 2,
    },
    tableHeaderRow: {
      flexDirection: 'row',
      borderBottomWidth: 1,
    },
    tableDataRow: {
      flexDirection: 'row',
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    indexCell: {
      width: 68,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerCell: {
      width: 140,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRightWidth: StyleSheet.hairlineWidth,
      justifyContent: 'center',
    },
    headerCellText: {
      fontSize: 11,
      fontWeight: '700',
    },
    dataCell: {
      width: 140,
      minHeight: 44,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRightWidth: StyleSheet.hairlineWidth,
      justifyContent: 'center',
    },
    dataCellText: {
      fontSize: 12,
    },
    indexCellText: {
      fontSize: 11,
      fontWeight: '600',
    },
    emptyTableNotice: {
      padding: 28,
      alignItems: 'center',
      minWidth: 320,
    },
    emptyTableText: {
      fontSize: 12,
      textAlign: 'center',
    },
    // Modals
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      borderRadius: webUserRadius.surface,
      borderWidth: 1,
      padding: 20,
      width: '100%',
      maxWidth: 360,
    },
    modalHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
      gap: 8,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '700',
      flex: 1,
    },
    templatePickerGrid: {
      gap: 8,
    },
    templatePill: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
    },
    templatePillText: {
      fontSize: 12,
      fontWeight: '600',
    },
    presetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 8,
    },
    presetChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    presetChipText: {
      fontSize: 11,
    },
    memberPickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    memberPickerEmptyState: {
      alignItems: 'center',
      gap: 8,
      paddingVertical: 24,
      paddingHorizontal: 12,
    },
    memberPickerStatusText: {
      fontSize: 13,
      textAlign: 'center',
    },
    memberPickerRetry: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    memberPickerRetryText: {
      fontSize: 13,
      fontWeight: '700',
    },
    modalCloseButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    settlementEmptyText: {
      fontSize: 13,
      lineHeight: 19,
      paddingVertical: 16,
    },
    settlementColumnsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 8,
      paddingHorizontal: 2,
    },
    settlementColumnLabel: {
      fontSize: 10,
      fontWeight: '600',
    },
    settlementPersonRow: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      paddingVertical: 12,
      gap: 8,
    },
    settlementPersonName: {
      fontSize: 14,
      fontWeight: '700',
    },
    settlementValuesRow: {
      flexDirection: 'row',
      gap: 8,
    },
    settlementValueCell: {
      flex: 1,
      gap: 4,
    },
    settlementValue: {
      fontSize: 12,
      fontWeight: '700',
    },
    settlementNotes: {
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      gap: 4,
    },
    settlementNoteInput: {
      minHeight: 64,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      fontSize: 12,
      lineHeight: 18,
    },
    settlementSaveStatus: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      fontSize: 12,
      textAlign: 'right',
    },
    memberNameText: {
      fontSize: 13,
      fontWeight: '500',
      flex: 1,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13,
    },
    inlineErrorText: {
      fontSize: 12,
      fontWeight: '600',
      marginTop: 8,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 8,
      marginTop: 16,
    },
    modalCancelBtn: {
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 8,
    },
    modalCancelText: {
      fontSize: 12,
      fontWeight: '600',
    },
    modalSubmitBtn: {
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 999,
      minWidth: 80,
      alignItems: 'center',
    },
    modalSubmitText: {
      fontSize: 12,
      fontWeight: '700',
    },
    createErrorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
    },
    createErrorBannerText: {
      fontSize: 12,
      fontWeight: '600',
      flex: 1,
    },
    createTemplatesSection: {
      marginBottom: 14,
    },
    createSectionLabel: {
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 8,
      paddingHorizontal: 4,
    },
    appleCreateCard: {
      backgroundColor: MOBILE_PALETTE.white,
      borderRadius: 12,
      marginBottom: 16,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    appleCreateTitleInput: {
      fontSize: 16,
      color: MOBILE_PALETTE.black,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontWeight: '500',
    },
    appleCreateHeaderRow: {
      paddingHorizontal: 16,
      paddingVertical: 11,
    },
    appleCreateHeaderLabel: {
      fontSize: 12,
      fontWeight: '600',
    },
    appleHairlineDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: MOBILE_PALETTE.borderIos,
      marginLeft: 16,
    },
    appleColumnBlock: {
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    appleColumnInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    appleColumnInput: {
      flex: 1,
      fontSize: 15,
      color: MOBILE_PALETTE.black,
      paddingVertical: 6,
    },
    appleAddColumnRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 13,
    },
    appleAddColumnText: {
      fontSize: 15,
      fontWeight: '600',
    },
    columnSheetCard: {
      borderWidth: 1,
      borderRadius: 16,
      padding: 16,
    },
    columnTypeChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
    },
    columnTypeChipText: {
      fontSize: 12,
    },
    columnActionsCard: {
      borderWidth: 1,
      borderRadius: 16,
      overflow: 'hidden',
    },
    columnMoveRow: {
      flexDirection: 'row',
      gap: 8,
      padding: 12,
    },
    columnMoveBtn: {
      flex: 1,
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: 1,
    },
    columnMoveBtnText: {
      fontSize: 12,
      fontWeight: '600',
      flexShrink: 1,
    },
    columnActionDivider: {
      height: StyleSheet.hairlineWidth,
    },
    columnListDivider: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 16,
    },
    columnDeleteActionRow: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 16,
    },
    columnDeleteActionText: {
      fontSize: 14,
      fontWeight: '600',
    },
    columnManageRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 16,
      paddingRight: 8,
      paddingVertical: 10,
      gap: 8,
    },
    columnManageInfo: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    columnManageTitle: {
      fontSize: 14,
      fontWeight: '600',
    },
    columnManageType: {
      fontSize: 11,
      fontWeight: '500',
    },
    columnManageActions: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    columnManageIconBtn: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
