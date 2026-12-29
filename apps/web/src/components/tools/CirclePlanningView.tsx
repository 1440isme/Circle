'use client';

import { LoadingIndicator } from '../ui/LoadingIndicator';
import { Pill } from '../ui/Pill';
import { Avatar } from '../ui/Avatar';
import { createPortal } from 'react-dom';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Loader2,
  Table,
  Check,
  Clock,
  AlertCircle,
  X,
  Share2,
  CheckSquare,
  Square,
  Wallet,
  Luggage,
  ListTodo,
  MapPin,
  Edit3,
  User,
  Calendar,
  Tag,
  Activity,
  FileText,
  DollarSign,
  Users,
} from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import { useFloatingToolbarInset } from '../../hooks/use-floating-toolbar-inset';
import {
  usePlanningSheetsQuery,
  usePlanningSheetDetailQuery,
  useCreatePlanningSheetMutation,
  useUpdatePlanningSheetMutation,
  useAddSheetColumnMutation,
  useUpdateSheetColumnMutation,
  useReorderSheetColumnsMutation,
  useDeleteSheetColumnMutation,
  useAddSheetRowMutation,
  useDeleteSheetRowMutation,
  useUpdateSheetCellMutation,
  useDeletePlanningSheetMutation,
  useSharePlanningSheetMutation,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '../../lib/socket';
import { PlanningSheetEntity, SheetCellEntity } from '@circle/types';
import { useAuthStore } from '../../stores/auth.store';
import { ConfirmModal } from '../ui/ConfirmModal';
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
  getExpenseMemberLabel,
  getExpenseParticipantIds,
  getExpenseSplitMemberIds,
  isExpensePayerColumn,
  isExpenseSplitColumn,
  resolveExpenseMemberId,
  formatVnd,
  parseVnd,
  PRESET_COLUMNS,
  ColumnPreset,
  PlanningTemplateType,
  SheetColumnType,
  SELECTABLE_PLANNING_TEMPLATE_TYPES,
  SHEET_COLUMN_TYPES,
  getUiExt,
  getPlanningTemplate,
} from '@circle/shared';

interface CirclePlanningViewProps {
  circleId: string;
}

interface MemberPickerState {
  target: 'cell' | 'participants';
  cellId?: string;
  mode: 'single' | 'multiple';
  isPayer: boolean;
  selectedMemberIds: string[];
  availableMemberIds: string[];
  allLabel: string;
  multipleTitle: string;
  top: number;
  bottom: number;
  left: number;
  width: number;
  maxHeight: number;
  openAbove: boolean;
}

interface MemberSelectionPopoverProps {
  picker: MemberPickerState;
  members: ExpenseMember[];
  isLoadingMembers: boolean;
  isMembersError: boolean;
  isSaving: boolean;
  labels: {
    singleTitle: string;
    allMembersLabel: string;
    unassignedLabel: string;
    save: string;
    cancel: string;
    loading: string;
    loadError: string;
    retry: string;
    empty: string;
  };
  popoverRef: { current: HTMLDivElement | null };
  onClose: () => void;
  onSelectSingle: (memberIdOrValue: string) => void;
  onSelectAll: () => void;
  onToggle: (memberId: string) => void;
  onSave: () => void;
  onRetry: () => void;
}

const MemberSelectionPopover: React.FC<MemberSelectionPopoverProps> = ({
  picker,
  members,
  isLoadingMembers,
  isMembersError,
  isSaving,
  labels,
  popoverRef,
  onClose,
  onSelectSingle,
  onSelectAll,
  onToggle,
  onSave,
  onRetry,
}) => {
  const availableMembers = members.filter((member) =>
    picker.availableMemberIds.includes(member.id),
  );
  const allSelected =
    picker.availableMemberIds.length > 0 &&
    picker.availableMemberIds.every((memberId) =>
      picker.selectedMemberIds.includes(memberId),
    );

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={picker.mode === 'multiple' ? picker.multipleTitle : labels.singleTitle}
      style={{
        left: picker.left,
        top: picker.openAbove ? undefined : picker.top,
        bottom: picker.openAbove ? picker.bottom : undefined,
        width: picker.width,
        maxHeight: picker.maxHeight,
      }}
      onClick={(event) => event.stopPropagation()}
      className="fixed z-[100] flex flex-col overflow-hidden rounded-xl border border-circle-hairline/80 p-2 shadow-xl glass-sheet dark:border-white/12"
    >
      <div className="mb-1 border-b border-circle-hairline/60 px-2 py-1 text-xs font-semibold text-circle-charcoal dark:border-white/10 dark:text-circle-dark-text">
        {picker.mode === 'multiple' ? picker.multipleTitle : labels.singleTitle}
      </div>
      <div className="min-h-0 max-h-48 space-y-1 overflow-y-auto">
        {isLoadingMembers && members.length === 0 ? (
          <p className="px-2 py-3 text-xs text-circle-slate dark:text-circle-dark-muted">
            {labels.loading}
          </p>
        ) : isMembersError && members.length === 0 ? (
          <div className="flex items-center justify-between gap-2 px-2 py-2">
            <span className="text-xs text-circle-coral dark:text-circle-dark-danger">
              {labels.loadError}
            </span>
            <button
              type="button"
              onClick={onRetry}
              className="text-xs font-semibold text-circle-primary"
            >
              {labels.retry}
            </button>
          </div>
        ) : picker.mode === 'multiple' ? (
          <>
            <button
              type="button"
              aria-pressed={allSelected}
              onClick={onSelectAll}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-circle-charcoal hover:bg-circle-wash dark:text-circle-dark-text dark:hover:bg-circle-dark-hover"
            >
              {allSelected ? (
                <CheckSquare className="h-4 w-4 shrink-0 text-circle-primary" />
              ) : (
                <Users className="h-4 w-4 shrink-0 text-circle-primary" />
              )}
              <span>{picker.allLabel}</span>
            </button>
            {availableMembers.length === 0 ? (
              <p className="px-2 py-2 text-xs text-circle-slate dark:text-circle-dark-muted">
                {labels.empty}
              </p>
            ) : (
              availableMembers.map((member) => {
                const selected = picker.selectedMemberIds.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onToggle(member.id)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-circle-charcoal hover:bg-circle-wash dark:text-circle-dark-text dark:hover:bg-circle-dark-hover"
                  >
                    {selected ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-circle-primary" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-circle-slate/60" />
                    )}
                    <span className="truncate font-medium">{member.displayName}</span>
                  </button>
                );
              })
            )}
          </>
        ) : (
          <>
            {!picker.isPayer && (
              <button
                type="button"
                onClick={() => onSelectSingle(labels.allMembersLabel)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-circle-charcoal hover:bg-circle-wash dark:text-circle-dark-text dark:hover:bg-circle-dark-hover"
              >
                <Users className="h-4 w-4 shrink-0 text-circle-primary" />
                <span>{labels.allMembersLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectSingle('')}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-circle-slate hover:bg-circle-wash dark:text-circle-dark-muted dark:hover:bg-circle-dark-hover"
            >
              <X className="h-4 w-4 shrink-0" />
              <span>{labels.unassignedLabel}</span>
            </button>
            {availableMembers.map((member) => (
              <button
                key={member.id}
                type="button"
                onClick={() => onSelectSingle(member.id)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-circle-charcoal hover:bg-circle-wash dark:text-circle-dark-text dark:hover:bg-circle-dark-hover"
              >
                {picker.selectedMemberIds.includes(member.id) ? (
                  <Check className="h-4 w-4 shrink-0 text-circle-primary" />
                ) : (
                  <User className="h-4 w-4 shrink-0 text-circle-slate/60" />
                )}
                <span className="truncate font-medium">{member.displayName}</span>
              </button>
            ))}
          </>
        )}
      </div>
      {picker.mode === 'multiple' && (
        <div className="mt-2 flex justify-end gap-2 border-t border-circle-hairline/60 pt-2 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1.5 text-xs text-circle-slate hover:bg-circle-wash dark:text-circle-dark-muted dark:hover:bg-circle-dark-hover"
          >
            {labels.cancel}
          </button>
          <button
            type="button"
            disabled={!picker.selectedMemberIds.length || isSaving}
            onClick={onSave}
            className="rounded-lg px-2 py-1.5 text-xs font-semibold text-circle-primary disabled:opacity-40"
          >
            {labels.save}
          </button>
        </div>
      )}
    </div>
  );
};

interface ExpenseSettlementDetailsButtonProps {
  circleId: string;
  sheet: PlanningSheetEntity;
  members: ExpenseMember[];
  className: string;
}

const ExpenseSettlementDetailsButton: React.FC<ExpenseSettlementDetailsButtonProps> = ({
  circleId,
  sheet,
  members,
  className,
}) => {
  const t = useLanguageStore((s) => s.t);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const updateSheetMutation = useUpdatePlanningSheetMutation(circleId, sheet.id);
  const [isOpen, setIsOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const notesDraftRef = useRef<Record<string, string>>({});
  const savedNotesRef = useRef<Record<string, string>>({});
  const metadataRef = useRef<Record<string, unknown>>(sheet.metadata || {});
  const saveQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entries = useMemo(
    () =>
      isOpen
        ? computeExpenseSettlement(
            sheet,
            members,
            getExpenseParticipantIds(sheet.metadata, members),
            t.collab.unassignedMember,
            currentUserId,
          )
        : [],
    [isOpen, sheet, members, currentUserId, t.collab.unassignedMember],
  );
  const persistNotes = useCallback((draft: Record<string, string>) => {
    const save = saveQueueRef.current.then(async () => {
      const saved = savedNotesRef.current;
      if (
        Object.keys(saved).length === Object.keys(draft).length &&
        Object.keys(saved).every((memberId) => saved[memberId] === draft[memberId])
      ) {
        return true;
      }

      setSaveStatus('saving');
      setSaveError(null);
      try {
        const updated = await updateSheetMutation.mutateAsync({
          metadata: {
            ...metadataRef.current,
            [EXPENSE_SETTLEMENT_NOTES_METADATA_KEY]: draft,
          },
        });
        metadataRef.current = updated.metadata || {
          ...metadataRef.current,
          [EXPENSE_SETTLEMENT_NOTES_METADATA_KEY]: draft,
        };
        savedNotesRef.current = draft;
        setSaveStatus('saved');
        return true;
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : t.collab.updateCellError);
        setSaveStatus('idle');
        return false;
      }
    });
    saveQueueRef.current = save;
    return save;
  }, [t.collab.updateCellError, updateSheetMutation]);

  const closeDetails = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (await persistNotes(notesDraftRef.current)) setIsOpen(false);
  }, [persistNotes]);

  const updateNote = (memberId: string, value: string) => {
    const next = { ...notesDraftRef.current, [memberId]: value };
    notesDraftRef.current = next;
    setNotesDraft(next);
    setSaveError(null);
    setSaveStatus('idle');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      void persistNotes(next);
    }, 500);
  };

  useEffect(() => {
    if (!isOpen) metadataRef.current = sheet.metadata || {};
  }, [isOpen, sheet.metadata]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void closeDetails();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [closeDetails, isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          const notes = getExpenseSettlementNotes(sheet.metadata);
          notesDraftRef.current = notes;
          savedNotesRef.current = notes;
          metadataRef.current = sheet.metadata || {};
          setNotesDraft(notes);
          setSaveError(null);
          setSaveStatus('idle');
          setIsOpen(true);
        }}
        className={className}
      >
        {t.collab.viewSettlementDetails}
      </button>
      {isOpen &&
        createPortal(
          <div
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) void closeDetails();
            }}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-6"
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label={t.collab.settlementTitle}
              className="glass-sheet flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-circle-hairline/80 shadow-xl dark:border-white/12"
            >
              <header className="flex items-center justify-between gap-4 border-b border-circle-hairline px-4 py-3 dark:border-circle-dark-border sm:px-6">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {t.collab.settlementTitle}
                  </h2>
                  <p className="truncate text-xs text-circle-slate dark:text-circle-dark-muted">
                    {sheet.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeDetails}
                  aria-label={t.common.close}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-circle-slate hover:bg-circle-wash dark:text-circle-dark-muted dark:hover:bg-circle-dark-hover"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>
              {entries.length === 0 ? (
                <p className="px-6 py-10 text-center text-sm text-circle-slate dark:text-circle-dark-muted">
                  {t.collab.settlementNoParticipants}
                </p>
              ) : (
                <div role="table" className="min-h-0 overflow-y-auto">
                  <div
                    role="row"
                    className="sticky top-0 z-10 hidden bg-circle-wash text-xs text-circle-slate dark:bg-circle-dark-surface dark:text-circle-dark-muted sm:grid sm:min-w-[920px] sm:grid-cols-[minmax(130px,1fr)_repeat(3,minmax(100px,0.7fr))_minmax(220px,2fr)]"
                  >
                    <span role="columnheader" className="px-4 py-3 font-semibold">
                      {t.collab.settlementPerson}
                    </span>
                    <span role="columnheader" className="px-4 py-3 font-semibold">
                      {t.collab.settlementPaid}
                    </span>
                    <span role="columnheader" className="px-4 py-3 font-semibold">
                      {t.collab.settlementShare}
                    </span>
                    <span role="columnheader" className="px-4 py-3 font-semibold">
                      {t.collab.settlementBalance}
                    </span>
                    <span role="columnheader" className="px-4 py-3 font-semibold">
                      {t.collab.settlementNotes}
                    </span>
                  </div>
                  {entries.map((entry) => (
                    <div
                      role="row"
                      key={entry.memberId}
                      className="grid grid-cols-3 gap-3 border-t border-circle-hairline px-3 py-3 dark:border-circle-dark-border sm:min-w-[920px] sm:grid-cols-[minmax(130px,1fr)_repeat(3,minmax(100px,0.7fr))_minmax(220px,2fr)] sm:gap-0 sm:px-0 sm:py-0"
                    >
                      <h3
                        role="cell"
                        className="col-span-3 font-semibold text-circle-charcoal dark:text-circle-dark-text sm:col-span-1 sm:px-4 sm:py-3"
                      >
                        {entry.displayName}
                      </h3>
                      {[
                        [t.collab.settlementPaid, entry.paid],
                        [t.collab.settlementShare, entry.share],
                        [t.collab.settlementBalance, entry.balance],
                      ].map(([label, amount], index) => (
                        <div
                          role="cell"
                          key={label as string}
                          className="min-w-0 text-circle-charcoal dark:text-circle-dark-text sm:px-4 sm:py-3"
                        >
                          <span className="block text-[11px] text-circle-slate dark:text-circle-dark-muted sm:hidden">
                            {label}
                          </span>
                          <span
                            className={`truncate text-xs font-semibold sm:text-sm ${
                              index === 2 ? 'sm:text-circle-primary' : ''
                            }`}
                          >
                            {formatVnd(amount as number)}
                          </span>
                        </div>
                      ))}
                      <div
                        role="cell"
                        className="col-span-3 text-xs text-circle-slate dark:text-circle-dark-muted sm:col-span-1 sm:max-w-sm sm:px-4 sm:py-3"
                      >
                        <label className="mb-1 block font-semibold sm:hidden">
                          {t.collab.settlementNotes}
                        </label>
                        <textarea
                          aria-label={`${t.collab.settlementNotes}: ${entry.displayName}`}
                          value={notesDraft[entry.memberId] ?? entry.notes}
                          onChange={(event) => updateNote(entry.memberId, event.target.value)}
                          rows={2}
                          className="w-full resize-y rounded-lg border border-circle-hairline bg-transparent px-2 py-1.5 text-xs text-circle-charcoal outline-none focus:border-circle-primary dark:border-circle-dark-border dark:text-circle-dark-text"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <footer className="min-h-12 border-t border-circle-hairline px-4 py-3 text-right text-xs dark:border-circle-dark-border sm:px-6">
                {saveError ? (
                  <p role="alert" className="text-circle-coral dark:text-circle-dark-danger">
                    {saveError}
                  </p>
                ) : saveStatus === 'saving' ? (
                  <p className="text-circle-slate dark:text-circle-dark-muted">
                    {t.common.loading}
                  </p>
                ) : saveStatus === 'saved' ? (
                  <p role="status" className="text-circle-slate dark:text-circle-dark-muted">
                    {t.collab.autoSaved}
                  </p>
                ) : null}
              </footer>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
};

export const CirclePlanningView: React.FC<CirclePlanningViewProps> = ({ circleId }) => {
  const { toolbarRef, contentStyle } = useFloatingToolbarInset();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const queryClient = useQueryClient();
  const currentUserId = useAuthStore((s) => s.user?.id);

  const activePlanningSheetId = useCircleStore((s) => s.activePlanningSheetId);
  const setActivePlanningSheetId = useCircleStore((s) => s.setActivePlanningSheetId);

  // Queries
  const { data: sheets = [], isLoading: isLoadingSheets } = usePlanningSheetsQuery(circleId);
  const {
    data: members = [],
    isLoading: isLoadingMembers,
    isError: isMembersError,
    refetch: refetchMembers,
  } = useCircleMembersQuery(circleId);
  const expenseMembers = useMemo<ExpenseMember[]>(
    () =>
      members.map((member) => {
        const displayName =
          member.nickname ||
          member.user?.profile?.displayName ||
          t.collab.memberDefault;
        return {
          id: member.userId,
          displayName,
          aliases: [
            member.nickname,
            member.user?.profile?.displayName,
            ...(member.userId === currentUserId ? ['Tôi', 'Me'] : []),
          ],
        };
      }),
    [members, currentUserId, t.collab.memberDefault],
  );

  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const { data: activeSheet, isLoading: isLoadingDetail } =
    usePlanningSheetDetailQuery(circleId, selectedSheetId);

  // Mutations
  const createSheetMutation = useCreatePlanningSheetMutation(circleId);
  const updateSheetMutation = useUpdatePlanningSheetMutation(circleId, selectedSheetId || '');
  const addColumnMutation = useAddSheetColumnMutation(circleId, selectedSheetId || '');
  const updateColumnMutation = useUpdateSheetColumnMutation(circleId, selectedSheetId || '');
  const reorderColumnsMutation = useReorderSheetColumnsMutation(circleId, selectedSheetId || '');
  const deleteColumnMutation = useDeleteSheetColumnMutation(circleId, selectedSheetId || '');
  const addRowMutation = useAddSheetRowMutation(circleId, selectedSheetId || '');
  const deleteRowMutation = useDeleteSheetRowMutation(circleId, selectedSheetId || '');
  const updateCellMutation = useUpdateSheetCellMutation(circleId, selectedSheetId || '');
  const deleteSheetMutation = useDeletePlanningSheetMutation(circleId);
  const shareSheetMutation = useSharePlanningSheetMutation(circleId, selectedSheetId || '');

  // Modals & form state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<PlanningTemplateType>('custom');
  const [draftColumns, setDraftColumns] = useState<Array<{ title: string; type: SheetColumnType }>>([]);
  const [columnsDirty, setColumnsDirty] = useState(false);
  const [newSheetTitle, setNewSheetTitle] = useState('');
  const [isCreatingTripFund, setIsCreatingTripFund] = useState(false);
  const [tripExpenseNavigation, setTripExpenseNavigation] = useState<{
    itineraryId: string;
    expenseSheetId: string;
  } | null>(null);

  const [isAddColumnModalOpen, setIsAddColumnModalOpen] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const [newColumnType, setNewColumnType] = useState<SheetColumnType>('text');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);

  // Column edit modal
  const [editingColumn, setEditingColumn] = useState<{ id: string; title: string; type: SheetColumnType } | null>(null);

  // Sheet Title inline edit state
  const [isEditingSheetTitle, setIsEditingSheetTitle] = useState(false);
  const [sheetTitleDraft, setSheetTitleDraft] = useState('');

  // Auto-save feedback state
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceCellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cell editing state
  const [editingCellId, setEditingCellId] = useState<string | null>(null);
  const focusedCellIdRef = useRef<string | null>(null);
  const [cellDraftValue, setCellDraftValue] = useState<string>('');
  const cellDraftValueRef = useRef<string>('');
  cellDraftValueRef.current = cellDraftValue;

  // Shared single/multiple member selection popover state.
  const [memberPicker, setMemberPicker] = useState<MemberPickerState | null>(null);
  const memberPickerCellId =
    memberPicker?.target === 'cell' ? memberPicker.cellId : undefined;
  const memberPickerRef = useRef<HTMLDivElement>(null);
  const memberPickerAnchor = useRef<HTMLElement | null>(null);
  const [isSavingParticipants, setIsSavingParticipants] = useState(false);
  useEffect(() => {
    memberPickerAnchor.current = null;
    setMemberPicker(null);
  }, [selectedSheetId]);

  // Confirmations & errors
  const [planningError, setPlanningError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: 'sheet' | 'column' | 'row';
    id: string;
    title: string;
    description?: string;
  } | null>(null);
  const [shareSuccessNotice, setShareSuccessNotice] = useState<string | null>(null);

  const handleExecuteConfirm = async () => {
    if (!confirmModal) return;
    try {
      if (confirmModal.type === 'sheet') {
        await handleDeleteSheet(confirmModal.id);
      } else if (confirmModal.type === 'column') {
        await handleDeleteColumn(confirmModal.id);
      } else if (confirmModal.type === 'row') {
        await handleDeleteRow(confirmModal.id);
      }
      setConfirmModal(null);
    } catch {
      // error handled in sub-handler
    }
  };

  const confirmModalElement = (
    <ConfirmModal
      isOpen={!!confirmModal?.isOpen}
      onClose={() => setConfirmModal(null)}
      onConfirm={handleExecuteConfirm}
      title={confirmModal?.title || ''}
      description={confirmModal?.description}
      confirmLabel={t.common.delete}
      variant="danger"
      isLoading={
        deleteSheetMutation.isPending ||
        deleteColumnMutation.isPending ||
        deleteRowMutation.isPending
      }
    />
  );

  // Jump from Command Center if activePlanningSheetId was set
  useEffect(() => {
    if (activePlanningSheetId) {
      setSelectedSheetId(activePlanningSheetId);
      setActivePlanningSheetId(null);
    }
  }, [activePlanningSheetId, setActivePlanningSheetId]);

  // Sync title draft when activeSheet loads
  useEffect(() => {
    if (activeSheet?.title) {
      setSheetTitleDraft(activeSheet.title);
    }
  }, [activeSheet?.title]);

  // Real-time Socket Synchronization
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !circleId) return;

    const handleSheetUpdate = (payload: any) => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
      if (payload?.sheetId || selectedSheetId) {
        void queryClient.invalidateQueries({
          queryKey: TOOLS_KEYS.planningSheetDetail(circleId, payload?.sheetId || selectedSheetId),
        });
      }
    };

    const handleSheetDeleted = (payload: any) => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
      if (selectedSheetId === payload?.sheetId) {
        setSelectedSheetId(null);
      }
    };

    socket.on('circle:sheet-cell-updated', handleSheetUpdate);
    socket.on('circle:sheet-structure-updated', handleSheetUpdate);
    socket.on('circle:sheet-deleted', handleSheetDeleted);

    return () => {
      socket.off('circle:sheet-cell-updated', handleSheetUpdate);
      socket.off('circle:sheet-structure-updated', handleSheetUpdate);
      socket.off('circle:sheet-deleted', handleSheetDeleted);
    };
  }, [circleId, selectedSheetId, queryClient]);

  // Join the feature room of every sheet in this circle: sheet broadcasts
  // are feature-scoped, so viewers must opt in per sheet to keep receiving
  // cell/structure/delete updates in realtime.
  const sheetIdsKey = sheets.map((sheet) => sheet.id).join(',');
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !circleId || !sheetIdsKey) return;
    const ids = sheetIdsKey.split(',');
    ids.forEach((id) =>
      socket.emit('circle:join-feature', { circleId, feature: `sheet:${id}` }),
    );
    return () => {
      ids.forEach((id) =>
        socket.emit('circle:leave-feature', { circleId, feature: `sheet:${id}` }),
      );
    };
  }, [circleId, sheetIdsKey]);

  // Keyboard escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCreateModalOpen(false);
        setIsAddColumnModalOpen(false);
        setEditingColumn(null);
        memberPickerAnchor.current?.focus({ preventScroll: true });
        memberPickerAnchor.current = null;
        setMemberPicker(null);
        setEditingCellId(null);
        setIsEditingSheetTitle(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!memberPicker) return;
    memberPickerRef.current?.querySelector('button')?.focus({ preventScroll: true });
    const close = () => {
      memberPickerAnchor.current = null;
      setMemberPicker(null);
    };
    const closeOutside = (event: PointerEvent) => {
      if (!memberPickerRef.current?.contains(event.target as Node) &&
          !memberPickerAnchor.current?.contains(event.target as Node)) close();
    };
    const closeOnScroll = (event: Event) => {
      if (!memberPickerRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('scroll', closeOnScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('scroll', closeOnScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [memberPicker]);

  // Cleanup auto-save timers
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (debounceCellTimerRef.current) clearTimeout(debounceCellTimerRef.current);
    };
  }, []);

  const activeExpenseParticipantIds = useMemo(
    () => (activeSheet ? getExpenseParticipantIds(activeSheet.metadata, expenseMembers) : []),
    [activeSheet, expenseMembers],
  );
  const tripExpectedPerPerson = useMemo(
    () =>
      activeSheet?.templateType === 'trip'
        ? computeTripExpectedPerPerson(activeSheet, activeExpenseParticipantIds.length)
        : 0,
    [activeSheet, activeExpenseParticipantIds.length],
  );

  // Computed summary for the active sheet dynamically taking circle members count into account
  const sheetSummary = useMemo(() => {
    if (!activeSheet) return null;
    return computePlanningSheetSummary(activeSheet, Math.max(1, activeExpenseParticipantIds.length));
  }, [activeSheet, activeExpenseParticipantIds.length]);
  const triggerAutoSaveFeedback = useCallback(() => {
    setAutoSaveStatus('saving');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      setAutoSaveStatus('saved');
      autoSaveTimerRef.current = setTimeout(() => {
        setAutoSaveStatus('idle');
      }, 2000);
    }, 400);
  }, []);

  // Handlers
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

  const handleCreateSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const titleToUse =
      newSheetTitle.trim() ||
      getTemplateDefaultTitle(selectedTemplate) ||
      t.collab.createSheet;

    try {
      const validDraftColumns = draftColumns
        .map((col) => ({ columnTitle: col.title.trim(), columnType: col.type }))
        .filter((col) => col.columnTitle.length > 0);
      const created = await createSheetMutation.mutateAsync({
        title: titleToUse,
        templateType: selectedTemplate,
        locale,
        columns: columnsDirty && validDraftColumns.length > 0 ? validDraftColumns : undefined,
      });
      setNewSheetTitle('');
      setIsCreateModalOpen(false);
      setSelectedSheetId(created.id);
    } catch (err: any) {
      setModalError(err?.message || t.collab.createSheetError);
    }
  };

  const handleOpenOrCreateTripFund = async () => {
    if (!activeSheet || activeSheet.templateType !== 'trip') return;
    if (
      tripExpenseNavigation?.itineraryId === activeSheet.id &&
      sheets.some((sheet) => sheet.id === tripExpenseNavigation.expenseSheetId)
    ) {
      setSelectedSheetId(tripExpenseNavigation.expenseSheetId);
      return;
    }

    setPlanningError(null);
    setIsCreatingTripFund(true);
    try {
      const created = await createSheetMutation.mutateAsync({
        title: t.collab.tripExpenseSheetTitle.replace('{itinerary}', activeSheet.title),
        templateType: 'expense',
        locale,
        initialRows: buildTripExpenseInitialRows(activeSheet),
      });
      queryClient.setQueryData<PlanningSheetEntity[]>(
        TOOLS_KEYS.planningSheets(circleId),
        (current) => [created, ...(current || []).filter((sheet) => sheet.id !== created.id)],
      );
      setTripExpenseNavigation({ itineraryId: activeSheet.id, expenseSheetId: created.id });
      setSelectedSheetId(created.id);
    } catch (error: any) {
      setPlanningError(error?.message || t.collab.createSheetError);
    } finally {
      setIsCreatingTripFund(false);
    }
  };

  // Sheet Title Auto-save Rename
  const handleSaveSheetTitle = async () => {
    if (!selectedSheetId || !sheetTitleDraft.trim() || sheetTitleDraft.trim() === activeSheet?.title) {
      setIsEditingSheetTitle(false);
      return;
    }
    try {
      triggerAutoSaveFeedback();
      await updateSheetMutation.mutateAsync({ title: sheetTitleDraft.trim() });
      setIsEditingSheetTitle(false);
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.createSheetError);
      setIsEditingSheetTitle(false);
    }
  };

  // Add Column with Preset
  const handleSelectPreset = (preset: ColumnPreset) => {
    setSelectedPresetId(preset.id);
    const presetTitle = locale === 'vi' ? preset.defaultTitle : preset.enTitle;
    setNewColumnTitle(presetTitle);
    setNewColumnType(preset.type);
  };

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!newColumnTitle.trim() || !selectedSheetId) return;

    try {
      await addColumnMutation.mutateAsync({
        columnTitle: newColumnTitle.trim(),
        columnType: newColumnType,
      });
      setNewColumnTitle('');
      setNewColumnType('text');
      setSelectedPresetId(null);
      setIsAddColumnModalOpen(false);
      triggerAutoSaveFeedback();
    } catch (err: any) {
      setModalError(err?.message || t.collab.addColumnError);
    }
  };

  // Update Column (Rename / Change type)
  const handleSaveColumnEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSheetId || !editingColumn || !editingColumn.title.trim()) return;

    try {
      triggerAutoSaveFeedback();
      await updateColumnMutation.mutateAsync({
        columnId: editingColumn.id,
        input: {
          columnTitle: editingColumn.title.trim(),
          columnType: editingColumn.type,
        },
      });
      setEditingColumn(null);
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.editColumn);
    }
  };

  const handleDeleteColumn = async (columnId: string) => {
    if (!selectedSheetId) return;
    setPlanningError(null);
    try {
      await deleteColumnMutation.mutateAsync(columnId);
      triggerAutoSaveFeedback();
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.deleteColumn);
    }
  };

  const handleAddRow = async () => {
    if (!selectedSheetId) return;
    setPlanningError(null);
    try {
      await addRowMutation.mutateAsync({});
      triggerAutoSaveFeedback();
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.addRowError);
    }
  };

  const handleDeleteRow = async (rowId: string) => {
    if (!selectedSheetId) return;
    setPlanningError(null);
    try {
      await deleteRowMutation.mutateAsync(rowId);
      triggerAutoSaveFeedback();
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.deleteRow);
    }
  };

  // Cell editing & auto-save
  const handleStartEditCell = (cell: SheetCellEntity) => {
    setEditingCellId(cell.id);
    setCellDraftValue(cell.cellValue || '');
  };

  const executeSaveCell = async (cellId: string, value: string) => {
    if (!selectedSheetId) return;
    try {
      triggerAutoSaveFeedback();
      await updateCellMutation.mutateAsync({
        cellId,
        input: { cellValue: value },
      });
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.updateCellError);
    }
  };

  const handleCellChange = (cellId: string, nextValue: string) => {
    setCellDraftValue(nextValue);
    if (debounceCellTimerRef.current) clearTimeout(debounceCellTimerRef.current);
    debounceCellTimerRef.current = setTimeout(() => {
      void executeSaveCell(cellId, nextValue);
    }, 600);
  };

  const handleCellBlur = (cellId: string) => {
    if (debounceCellTimerRef.current) clearTimeout(debounceCellTimerRef.current);
    void executeSaveCell(cellId, cellDraftValueRef.current);
    setEditingCellId(null);
  };

  const handleToggleCheckboxCell = async (cell: SheetCellEntity) => {
    if (!selectedSheetId) return;
    const nextVal = cell.cellValue === 'true' ? '' : 'true';
    void executeSaveCell(cell.id, nextVal);
  };

  const handleCycleStatusCell = async (cell: SheetCellEntity) => {
    if (!selectedSheetId) return;
    const current = cell.cellValue || 'todo';
    const nextStatus = current === 'todo' ? 'in_progress' : current === 'in_progress' ? 'done' : 'todo';
    void executeSaveCell(cell.id, nextStatus);
  };

  // Member Assignee Selection (Auto-save)
  const openMemberPicker = (
    cellId: string,
    button: HTMLButtonElement,
    column: { columnTitle: string },
    currentValue: string,
  ) => {
    if (memberPicker?.target === 'cell' && memberPicker.cellId === cellId) {
      closeMemberPicker();
      return;
    }

    memberPickerAnchor.current = button;
    const anchor = button.getBoundingClientRect();
    const gap = 4;
    const margin = 8;
    const viewportHeight = window.innerHeight;
    const below = viewportHeight - anchor.bottom - gap - margin;
    const above = anchor.top - gap - margin;
    const openAbove = below < 248 && above > below;
    const width = Math.min(224, window.innerWidth - margin * 2);
    const isSplitColumn = isExpenseSplitColumn(column);
    const isPayer = isExpensePayerColumn(column);
    const isMultipleSelection =
      isSplitColumn || activeSheet?.templateType !== 'expense';
    const availableMemberIds =
      isMultipleSelection || (isPayer && activeSheet?.templateType === 'expense')
        ? activeExpenseParticipantIds
        : expenseMembers.map((member) => member.id);
    setMemberPicker({
      target: 'cell',
      cellId,
      mode: isMultipleSelection ? 'multiple' : 'single',
      isPayer,
      availableMemberIds,
      allLabel: isSplitColumn ? t.collab.splitAllLabel : t.collab.allParticipantsLabel,
      multipleTitle: isSplitColumn
        ? t.collab.selectExpenseParticipants
        : t.collab.selectResponsibleMembers,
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
      top: anchor.bottom + gap,
      bottom: viewportHeight - anchor.top + gap,
      left: Math.max(margin, Math.min(anchor.left, window.innerWidth - width - margin)),
      width,
      maxHeight: Math.max(0, openAbove ? above : below),
      openAbove,
    });
  };

  const openExpenseParticipantPicker = (button: HTMLButtonElement) => {
    if (memberPicker?.target === 'participants') {
      setMemberPicker(null);
      return;
    }

    memberPickerAnchor.current = button;
    const anchor = button.getBoundingClientRect();
    const gap = 4;
    const margin = 8;
    const viewportHeight = window.innerHeight;
    const below = viewportHeight - anchor.bottom - gap - margin;
    const above = anchor.top - gap - margin;
    const openAbove = below < 248 && above > below;
    const width = Math.min(256, window.innerWidth - margin * 2);
    const availableMemberIds = expenseMembers.map((member) => member.id);
    setMemberPicker({
      target: 'participants',
      mode: 'multiple',
      isPayer: false,
      selectedMemberIds: activeExpenseParticipantIds,
      availableMemberIds,
      allLabel: t.collab.allMembersLabel,
      multipleTitle: t.collab.selectPlanningParticipants,
      top: anchor.bottom + gap,
      bottom: viewportHeight - anchor.top + gap,
      left: Math.max(margin, Math.min(anchor.left, window.innerWidth - width - margin)),
      width,
      maxHeight: Math.max(0, openAbove ? above : below),
      openAbove,
    });
  };

  const closeMemberPicker = () => {
    memberPickerAnchor.current?.focus({ preventScroll: true });
    memberPickerAnchor.current = null;
    setMemberPicker(null);
  };

  const handleSelectMember = (memberIdOrValue: string) => {
    if (!memberPicker || memberPicker.target !== 'cell' || !memberPicker.cellId) return;
    const selectedMember = expenseMembers.find((member) => member.id === memberIdOrValue);
    const value =
      memberPicker?.isPayer && selectedMember
        ? encodeExpenseMemberValue(selectedMember.id)
        : selectedMember?.displayName || memberIdOrValue;
    const cellId = memberPicker.cellId;
    closeMemberPicker();
    void executeSaveCell(cellId, value);
  };

  const toggleMemberPickerSelection = (memberId: string) => {
    setMemberPicker((picker) => {
      if (!picker) return picker;
      const selected = new Set(picker.selectedMemberIds);
      if (selected.has(memberId)) selected.delete(memberId);
      else selected.add(memberId);
      return { ...picker, selectedMemberIds: [...selected] };
    });
  };

  const selectAllMemberPickerOptions = () => {
    setMemberPicker((picker) =>
      picker ? { ...picker, selectedMemberIds: picker.availableMemberIds } : picker,
    );
  };

  const saveMemberPickerSelection = async () => {
    if (!memberPicker || memberPicker.mode !== 'multiple' || memberPicker.selectedMemberIds.length === 0) {
      return;
    }
    if (memberPicker.target === 'participants') {
      const saved = await saveExpenseParticipants(memberPicker.selectedMemberIds);
      if (saved) closeMemberPicker();
      return;
    }
    if (!memberPicker.cellId) return;
    const isAllParticipants =
      memberPicker.selectedMemberIds.length === memberPicker.availableMemberIds.length &&
      memberPicker.availableMemberIds.every((memberId) =>
        memberPicker.selectedMemberIds.includes(memberId),
      );
    const cellId = memberPicker.cellId;
    const selectedMemberIds = memberPicker.selectedMemberIds;
    closeMemberPicker();
    void executeSaveCell(
      cellId,
      isAllParticipants
        ? ALL_EXPENSE_PARTICIPANTS
        : encodeExpenseParticipantSelection(selectedMemberIds),
    );
  };

  const saveExpenseParticipants = async (memberIds: string[]) => {
    if (!activeSheet || isSavingParticipants || memberIds.length === 0) return false;
    setPlanningError(null);
    setIsSavingParticipants(true);
    try {
      await updateSheetMutation.mutateAsync({
        metadata: {
          ...(activeSheet.metadata || {}),
          expenseParticipantIds: memberIds,
        },
      });
      return true;
    } catch (error: any) {
      setPlanningError(error?.message || t.collab.updateCellError);
      return false;
    } finally {
      setIsSavingParticipants(false);
    }
  };

  const handleDeleteSheet = async (sheetId: string) => {
    setPlanningError(null);
    try {
      await deleteSheetMutation.mutateAsync(sheetId);
      if (selectedSheetId === sheetId) {
        setSelectedSheetId(null);
      }
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.deleteSheetError);
    }
  };

  const handleShareToChat = async () => {
    if (!selectedSheetId) return;
    setPlanningError(null);
    try {
      await shareSheetMutation.mutateAsync();
      setShareSuccessNotice(t.collab.sharedSheetSuccess);
      setTimeout(() => setShareSuccessNotice(null), 3500);
    } catch (err: any) {
      setPlanningError(err?.message || t.collab.shareSheetToChat);
    }
  };

  // Helper to test if a column is a member assignee column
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
    activeSheet?.templateType === 'expense' && activeSheet.columns[0]?.id === col.id
      ? t.collab.expenseNameColumn
      : col.columnTitle;

  // Template cards definition (ordered by SELECTABLE_PLANNING_TEMPLATE_TYPES)
  const templateCardMeta: Record<
    (typeof SELECTABLE_PLANNING_TEMPLATE_TYPES)[number],
    {
      title: string;
      desc: string;
      icon: React.ComponentType<{ className?: string }>;
    }
  > = {
    expense: {
      title: t.collab.templateExpenseTitle,
      desc: t.collab.templateExpenseDesc,
      icon: Wallet,
    },
    task: {
      title: t.collab.templateTaskTitle,
      desc: t.collab.templateTaskDesc,
      icon: ListTodo,
    },
    trip: {
      title: t.collab.templateTripTitle,
      desc: t.collab.templateTripDesc,
      icon: MapPin,
    },
    packing: {
      title: t.collab.templatePackingTitle,
      desc: t.collab.templatePackingDesc,
      icon: Luggage,
    },
  };

  const templateCards = SELECTABLE_PLANNING_TEMPLATE_TYPES.map((type) => ({
    type,
    ...templateCardMeta[type],
  }));

  // Helper for preset icons
  const getPresetIcon = (iconName: string) => {
    switch (iconName) {
      case 'check-square':
        return <CheckSquare className="w-4 h-4" />;
      case 'activity':
        return <Activity className="w-4 h-4" />;
      case 'user':
        return <User className="w-4 h-4" />;
      case 'dollar-sign':
        return <DollarSign className="w-4 h-4" />;
      case 'calendar':
        return <Calendar className="w-4 h-4" />;
      case 'file-text':
        return <FileText className="w-4 h-4" />;
      case 'tag':
        return <Tag className="w-4 h-4" />;
      default:
        return <Check className="w-4 h-4" />;
    }
  };

  // =========================================================================
  // VIEW: SHEET DETAIL (SPREADSHEET GRID)
  // =========================================================================
  if (selectedSheetId) {
    return (
      <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
        {/* Floating Top Controls */}
        <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-20 flex flex-col items-center px-4 md:px-6 gap-2">
          <div ref={toolbarRef} className="w-full flex items-center justify-between gap-2 flex-wrap">
            {/* Left side: Back to Planning Board + Sheet Title with Inline Rename */}
            <div className="pointer-events-auto flex items-center gap-2 max-w-full sm:max-w-md">
              <Pill
                onClick={() => {
                  setMemberPicker(null);
                  if (
                    tripExpenseNavigation &&
                    tripExpenseNavigation.expenseSheetId === selectedSheetId &&
                    activeSheet?.templateType === 'expense'
                  ) {
                    setSelectedSheetId(tripExpenseNavigation.itineraryId);
                  } else {
                    setSelectedSheetId(null);
                  }
                }}
                title={
                  tripExpenseNavigation?.expenseSheetId === selectedSheetId &&
                  activeSheet?.templateType === 'expense'
                    ? t.collab.tripSheetTab
                    : t.collab.planningBoard || 'Bảng kế hoạch'
                }
              >
                <ChevronLeft className="h-4 w-4 shrink-0 text-circle-sage dark:text-circle-dark-primary" />
                <span>
                  {tripExpenseNavigation?.expenseSheetId === selectedSheetId &&
                  activeSheet?.templateType === 'expense'
                    ? t.collab.tripSheetTab
                    : t.collab.planningBoard || 'Bảng kế hoạch'}
                </span>
              </Pill>

              {/* Sheet Title Display & Rename */}
              <Pill align="start" className="min-w-0">
                {isEditingSheetTitle ? (
                  <input
                    type="text"
                    value={sheetTitleDraft}
                    onChange={(e) => setSheetTitleDraft(e.target.value)}
                    onBlur={handleSaveSheetTitle}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSaveSheetTitle();
                      if (e.key === 'Escape') setIsEditingSheetTitle(false);
                    }}
                    className="text-xs sm:text-sm font-bold bg-transparent outline-none text-circle-charcoal dark:text-circle-dark-text border-b border-circle-primary w-28 sm:w-44"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingSheetTitle(true)}
                    className="flex min-w-0 items-center gap-1.5 cursor-pointer group"
                    title={t.collab.renameSheet}
                  >
                    <span className="text-xs sm:text-sm font-bold text-circle-charcoal dark:text-circle-dark-text truncate max-w-[120px] sm:max-w-[180px]">
                      {activeSheet?.title || '...'}
                    </span>
                    <Edit3 className="w-3 h-3 text-circle-slate/60 group-hover:text-circle-primary transition-colors shrink-0" />
                  </button>
                )}
              </Pill>

              {/* Auto-save status feedback badge */}
              {autoSaveStatus !== 'idle' && (
                <Pill size="sm" variant="muted" className="max-sm:hidden animate-fade-in">
                  {autoSaveStatus === 'saving' ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin text-circle-primary" />
                      <span>{t.collab.autoSaving || 'Đang lưu...'}</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3 h-3 text-circle-success" />
                      <span>{t.collab.autoSaved || 'Đã lưu'}</span>
                    </>
                  )}
                </Pill>
              )}
            </div>

            {/* Right side: Actions */}
            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <Pill
                onClick={handleShareToChat}
                disabled={shareSheetMutation.isPending}
                title={t.collab.shareSheetToChat}
              >
                {shareSheetMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-circle-sage" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-circle-sage dark:text-circle-dark-primary" />
                )}
                <span className="hidden md:inline">{t.collab.shareSheetToChat}</span>
              </Pill>

              <Pill
                onClick={() => {
                  setModalError(null);
                  setNewColumnTitle('');
                  setNewColumnType('text');
                  setSelectedPresetId(null);
                  setIsAddColumnModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5 text-circle-sage dark:text-circle-dark-primary" />
                <span>{t.collab.addColumn}</span>
              </Pill>

              <Pill variant="primary" onClick={handleAddRow} disabled={addRowMutation.isPending}>
                <Plus className="w-3.5 h-3.5" />
                <span>{t.collab.addRow}</span>
              </Pill>

              <button
                type="button"
                onClick={() =>
                  setConfirmModal({
                    isOpen: true,
                    type: 'sheet',
                    id: selectedSheetId,
                    title: t.collab.deleteSheet,
                    description: t.collab.deleteSheetConfirm,
                  })
                }
                className="inline-flex items-center justify-center w-9 h-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-danger/10 text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger transition-all active:scale-95 cursor-pointer"
                title={t.collab.deleteSheet}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Share Success Notice */}
          {shareSuccessNotice && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-circle-success/30 bg-circle-success/10 px-4 py-2 text-xs font-semibold text-circle-success dark:text-circle-dark-success shadow-sm animate-fade-in">
              <Check className="w-4 h-4" />
              <span>{shareSuccessNotice}</span>
            </div>
          )}
        </div>

        {/* Spreadsheet Content Area */}
        <div
          style={contentStyle}
          className="flex-1 overflow-auto p-6 pt-28 lg:pt-20 pb-28 bg-transparent"
        >
          {planningError && (
            <div className="mb-4 max-w-5xl mx-auto flex items-center justify-between gap-2 rounded-2xl border border-circle-danger/30 bg-circle-danger/10 px-4 py-2.5 text-xs font-medium text-circle-danger dark:text-circle-dark-danger">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{planningError}</span>
              </div>
              <button type="button" onClick={() => setPlanningError(null)} className="p-1">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {isLoadingDetail ? (
            <div className="h-full flex items-center justify-center">
              <LoadingIndicator label={t.common.loading} size="lg" />
            </div>
          ) : !activeSheet ? (
            <div className="h-full flex items-center justify-center text-circle-slate dark:text-circle-dark-muted">
              {t.collab.sheetEmptyTitle}
            </div>
          ) : (
            <div className="inline-block min-w-full align-middle">
              <div className="border border-circle-hairline dark:border-circle-dark-border rounded-2xl overflow-hidden bg-white dark:bg-circle-dark-surface shadow-xs">
                <table className="min-w-full divide-y divide-circle-hairline dark:divide-circle-dark-border">
                  {/* Table Header */}
              <thead className="bg-circle-canvas dark:bg-circle-dark-surface/80">
                    <tr>
                      <th
                        scope="col"
                        className="w-12 px-3 py-3.5 text-center text-xs font-bold text-circle-slate dark:text-circle-dark-muted uppercase tracking-wider border-r border-circle-hairline dark:border-circle-dark-border select-none"
                      >
                        #
                      </th>
                      {activeSheet.columns.map((col, colIdx) => {
                        return (
                          <th
                            key={col.id}
                            scope="col"
                            className="px-4 py-3 text-left text-xs font-bold text-circle-charcoal dark:text-circle-dark-text uppercase tracking-wider border-r border-circle-hairline dark:border-circle-dark-border min-w-[170px] group relative select-none"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="min-w-0 truncate">{getColumnDisplayTitle(col)}</span>
                              <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={colIdx === 0 || reorderColumnsMutation.isPending}
                                  onClick={() => {
                                    const ids = activeSheet.columns.map((c) => c.id);
                                    [ids[colIdx - 1], ids[colIdx]] = [ids[colIdx]!, ids[colIdx - 1]!];
                                    reorderColumnsMutation.mutate({ columnIds: ids });
                                  }}
                                  className="p-1 rounded text-circle-slate hover:text-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-hover transition-colors disabled:opacity-30"
                                  title={t.collab.moveColumnLeft}
                                  aria-label={t.collab.moveColumnLeft}
                                >
                                  <ChevronLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={colIdx === activeSheet.columns.length - 1 || reorderColumnsMutation.isPending}
                                  onClick={() => {
                                    const ids = activeSheet.columns.map((c) => c.id);
                                    [ids[colIdx + 1], ids[colIdx]] = [ids[colIdx]!, ids[colIdx + 1]!];
                                    reorderColumnsMutation.mutate({ columnIds: ids });
                                  }}
                                  className="p-1 rounded text-circle-slate hover:text-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-hover transition-colors disabled:opacity-30"
                                  title={t.collab.moveColumnRight}
                                  aria-label={t.collab.moveColumnRight}
                                >
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingColumn({
                                      id: col.id,
                                      title: getColumnDisplayTitle(col),
                                      type: (col.columnType || 'text') as SheetColumnType,
                                    })
                                  }
                                  className="p-1 rounded text-circle-slate hover:text-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-hover transition-colors"
                                  title={t.collab.editColumn}
                                  aria-label={t.collab.editColumn}
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setMemberPicker(null);
                                    setConfirmModal({
                                      isOpen: true,
                                      type: 'column',
                                      id: col.id,
                                      title: t.collab.deleteColumn,
                                      description:
                                        activeSheet.templateType === 'expense' &&
                                        (isExpensePayerColumn(col) ||
                                          isExpenseSplitColumn(col) ||
                                          col.columnType === 'currency')
                                          ? t.collab.deleteExpenseFormulaColumnConfirm
                                          : t.collab.deleteColumnConfirm,
                                    });
                                  }}
                                  className="p-1 rounded text-circle-slate hover:text-circle-danger hover:bg-circle-danger/10 transition-colors"
                                  title={t.collab.deleteColumn}
                                  aria-label={t.collab.deleteColumn}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  {/* Table Body */}
                  <tbody className="divide-y divide-circle-hairline dark:divide-circle-dark-border bg-white dark:bg-circle-dark-surface">
                    {activeSheet.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={activeSheet.columns.length + 1}
                          className="text-center py-12 text-sm text-circle-slate dark:text-circle-dark-muted"
                        >
                          {t.collab.sheetEmptyRows}
                        </td>
                      </tr>
                    ) : (
                      activeSheet.rows.map((row, rIdx) => {
                        return (
                          <tr
                            key={row.id}
                            className="group hover:bg-circle-wash/50 dark:hover:bg-circle-dark-hover/40 transition-colors"
                          >
                            {/* Row Index & Row Delete Action */}
                            <td className="w-12 px-2 py-2 text-center text-xs font-medium text-circle-slate dark:text-circle-dark-muted border-r border-circle-hairline dark:border-circle-dark-border select-none bg-circle-canvas/50 dark:bg-circle-dark-surface/50 relative">
                              <div className="flex items-center justify-center">
                                <span className="group-hover:hidden">{rIdx + 1}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMemberPicker(null);
                                    setConfirmModal({
                                      isOpen: true,
                                      type: 'row',
                                      id: row.id,
                                      title: t.collab.deleteRow,
                                      description: t.collab.deleteRowConfirm,
                                    });
                                  }}
                                  className="hidden group-hover:flex items-center justify-center text-circle-slate hover:text-circle-danger p-0.5 rounded transition-colors"
                                  title={t.collab.deleteRow}
                                  aria-label={t.collab.deleteRow}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>

                            {/* Cells */}
                            {activeSheet.columns.map((col) => {
                              const cell = row.cells.find((c) => c.columnId === col.id);
                              const isEditing = cell && editingCellId === cell.id;
                              const isMemberCol = isMemberColumn(col);
                              const colType = (col.columnType || (isMemberCol ? 'member' : 'text')) as SheetColumnType;
                              const isMemberPickerOpen = cell && memberPickerCellId === cell.id;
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
                                      activeSheet?.templateType === 'expense' &&
                                        (isExpensePayerColumn(col) || isExpenseSplitColumn(col))
                                        ? activeExpenseParticipantIds
                                        : undefined,
                                    )
                                  : cell?.cellValue || t.collab.unassignedMember;

                              return (
                                <td
                                  key={col.id}
                                  className={`px-3 py-2 text-sm border-r border-circle-hairline dark:border-circle-dark-border relative group/cell align-top transition-colors ${
                                    isEditing
                                      ? 'ring-2 ring-inset ring-circle-primary bg-circle-primary/[0.05] dark:bg-circle-dark-primary/[0.08]'
                                      : ''
                                  }`}
                                  onClick={() => {
                                    if (!cell || isMemberCol) return;
                                    if (colType === 'checkbox') {
                                      void handleToggleCheckboxCell(cell);
                                    } else if (colType === 'status') {
                                      void handleCycleStatusCell(cell);
                                    } else if (!isEditing) {
                                      handleStartEditCell(cell);
                                    }
                                  }}
                                >
                                  {/* Member Assignee Cell */}
                                  {isMemberCol ? (
                                    <div className="relative min-h-[28px] flex items-center justify-between cursor-pointer">
                                      <button
                                        type="button"
                                        disabled={!cell}
                                        aria-label={t.collab.selectMemberPrompt}
                                        aria-haspopup="dialog"
                                        aria-expanded={Boolean(isMemberPickerOpen)}
                                        onClick={(event) => {
                                          if (cell) {
                                            openMemberPicker(
                                              cell.id,
                                              event.currentTarget,
                                              col,
                                              cell.cellValue || '',
                                            );
                                          }
                                        }}
                                        className="flex w-full items-center gap-1.5 text-left"
                                      >
                                        {memberCellLabel && memberCellLabel !== t.collab.unassignedMember ? (
                                          (() => {
                                            const matchedMember = members.find(
                                              (m) =>
                                                m.userId === cell?.cellValue ||
                                                m.nickname === cell?.cellValue ||
                                                m.user?.profile?.displayName === cell?.cellValue,
                                            );
                                            return (
                                              <Avatar
                                                name={
                                                  matchedMember?.user?.profile?.displayName ||
                                                  matchedMember?.nickname ||
                                                  memberCellLabel
                                                }
                                                src={matchedMember?.user?.profile?.avatarUrl}
                                                size={20}
                                                variant="user"
                                              />
                                            );
                                          })()
                                        ) : (
                                          <div className="w-5 h-5 rounded-full bg-circle-primary/15 text-circle-primary flex items-center justify-center text-[10px] font-bold">
                                            <User className="w-3 h-3" />
                                          </div>
                                        )}
                                        <span
                                          className={`text-sm ${
                                            memberCellLabel !== t.collab.unassignedMember
                                              ? 'font-medium text-circle-charcoal dark:text-circle-dark-text'
                                              : 'text-circle-slate/40 dark:text-circle-dark-muted/40 italic text-xs'
                                          }`}
                                        >
                                          {memberCellLabel}
                                        </span>
                                      </button>

                                    </div>
                                  ) : isEditing ? (
                                    /* Inline Text / Currency Edit with Auto-save on blur / debounced change */
                                    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }} className="min-h-[28px]" onClick={(e) => e.stopPropagation()}>
                                      {colType === 'currency' ? (
                                        <input
                                          type="number"
                                          value={cellDraftValue}
                                          ref={(el) => {
                                            if (el && focusedCellIdRef.current !== cell.id) {
                                              focusedCellIdRef.current = cell.id;
                                              const len = el.value.length;
                                              try { el.setSelectionRange(len, len); } catch {
                                                // This input type has no text selection.
                                              }
                                            }
                                          }}
                                          onChange={(e) => handleCellChange(cell.id, e.target.value)}
                                          onBlur={() => {
                                            focusedCellIdRef.current = null;
                                            handleCellBlur(cell.id);
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              focusedCellIdRef.current = null;
                                              handleCellBlur(cell.id);
                                            }
                                            if (e.key === 'Escape') {
                                              focusedCellIdRef.current = null;
                                              setEditingCellId(null);
                                            }
                                          }}
                                          className="block w-full p-0 m-0 border-0 bg-transparent text-sm leading-relaxed font-semibold font-mono tabular-nums text-circle-charcoal dark:text-circle-dark-text outline-none"
                                        />
                                      ) : (
                                        <textarea
                                          rows={1}
                                          value={cellDraftValue}
                                          ref={(el) => {
                                            if (el) {
                                              el.style.height = 'auto';
                                              el.style.height = `${el.scrollHeight}px`;
                                              if (focusedCellIdRef.current !== cell.id) {
                                                focusedCellIdRef.current = cell.id;
                                                const len = el.value.length;
                                                el.setSelectionRange(len, len);
                                              }
                                            }
                                          }}
                                          onChange={(e) => {
                                            e.currentTarget.style.height = 'auto';
                                            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                                            handleCellChange(cell.id, e.target.value);
                                          }}
                                          onBlur={() => {
                                            focusedCellIdRef.current = null;
                                            handleCellBlur(cell.id);
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                              e.preventDefault();
                                              focusedCellIdRef.current = null;
                                              handleCellBlur(cell.id);
                                            }
                                            if (e.key === 'Escape') {
                                              focusedCellIdRef.current = null;
                                              setEditingCellId(null);
                                            }
                                          }}
                                          className="block w-full p-0 m-0 border-0 bg-transparent text-sm leading-relaxed font-normal text-circle-charcoal dark:text-circle-dark-text outline-none resize-none overflow-hidden whitespace-pre-wrap break-words"
                                        />
                                      )}
                                    </div>
                                  ) : colType === 'checkbox' ? (
                                    /* Checkbox toggle */
                                    <div className="flex items-center justify-center min-h-[28px] cursor-pointer">
                                      {cell?.cellValue === 'true' ? (
                                        <CheckSquare className="w-5 h-5 text-circle-sage dark:text-circle-dark-primary transition-transform active:scale-90" />
                                      ) : (
                                        <Square className="w-5 h-5 text-circle-slate/40 hover:text-circle-slate transition-colors active:scale-90" />
                                      )}
                                    </div>
                                  ) : colType === 'status' ? (
                                    /* Status cycle */
                                    <div className="flex items-center min-h-[28px] cursor-pointer">
                                      {cell?.cellValue === 'done' ? (
                                        <Pill size="sm" variant="success">
                                          <Check className="w-3 h-3" />
                                          {t.collab.completed}
                                        </Pill>
                                      ) : cell?.cellValue === 'in_progress' ? (
                                        <Pill size="sm" variant="warning">
                                          {t.collab.progress}
                                        </Pill>
                                      ) : (
                                        <Pill size="sm" variant="muted">
                                          {t.collab.markUncompleted}
                                        </Pill>
                                      )}
                                    </div>
                                  ) : colType === 'currency' ? (
                                    /* Currency display */
                                    <div className="flex items-center justify-between min-h-[28px] cursor-pointer font-mono tabular-nums">
                                      <span
                                        className={
                                          cell?.cellValue
                                            ? 'text-circle-charcoal dark:text-circle-dark-text font-semibold text-sm'
                                            : 'text-circle-slate/40 dark:text-circle-dark-muted/40 italic text-xs'
                                        }
                                      >
                                        {cell?.cellValue ? formatVnd(parseVnd(cell.cellValue)) : '0đ'}
                                      </span>
                                    </div>
                                  ) : (
                                    /* Plain text */
                                    <div className="min-h-[28px] cursor-pointer">
                                      <span
                                        className={`block w-full text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                          cell?.cellValue
                                            ? 'text-circle-charcoal dark:text-circle-dark-text font-normal'
                                            : 'text-circle-slate/40 dark:text-circle-dark-muted/40 italic text-xs'
                                        }`}
                                      >
                                        {cell?.cellValue || '—'}
                                      </span>

                                      {cell?.lastEditedBy && (
                                        <div
                                          className="pointer-events-none absolute right-2 top-1.5 opacity-0 group-hover/cell:opacity-100 transition-opacity flex items-center gap-1 text-[10px] text-circle-slate dark:text-circle-dark-muted bg-circle-wash/95 dark:bg-circle-dark-hover/95 px-1.5 py-0.5 rounded-full shadow-xs"
                                          title={`${t.collab.editCellHint} (${
                                            cell.lastEditedBy.user?.profile?.displayName ||
                                            t.collab.memberDefault
                                          })`}
                                        >
                                          <Clock className="w-2.5 h-2.5" />
                                          <span className="truncate max-w-[60px]">
                                            {cell.lastEditedBy.user?.profile?.displayName?.split(' ')[0] ||
                                              t.collab.memberDefault}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Floating Bottom Glass Summary Footer (Dynamic calculations for Expense & Progress) */}
        {sheetSummary && (
          <div className="absolute bottom-3 left-3 right-3 z-20 mx-auto flex max-w-4xl flex-col gap-2 rounded-2xl border border-circle-hairline/80 px-4 py-3 shadow-lg glass-sheet backdrop-blur-xl dark:border-white/12 sm:bottom-4 sm:left-4 sm:right-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
                {activeSheet && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={memberPicker?.target === 'participants'}
                    onClick={(event) => openExpenseParticipantPicker(event.currentTarget)}
                    className="flex min-h-11 shrink-0 items-center gap-2 rounded-full px-2 hover:bg-circle-wash dark:hover:bg-circle-dark-hover"
                  >
                    <Users className="h-4 w-4 text-circle-primary" />
                    <span>{t.collab.expenseParticipants}</span>
                    <span className="font-normal text-circle-slate dark:text-circle-dark-muted">
                      {t.collab.participantCount
                        .replace('{selected}', String(activeExpenseParticipantIds.length))
                        .replace('{total}', String(members.length))}
                    </span>
                  </button>
                )}
                {((sheetSummary.totalVnd || 0) > 0 ||
                  activeSheet?.templateType === 'trip' ||
                  activeSheet?.templateType === 'expense') && (
                  <div
                    className={`flex items-center gap-2 ${
                      activeSheet?.templateType === 'expense'
                        ? 'border-l border-circle-hairline pl-4 dark:border-white/12'
                        : ''
                    }`}
                  >
                    <span className="text-circle-slate dark:text-circle-dark-muted">
                      {activeSheet?.templateType === 'trip'
                        ? t.collab.totalExpected
                        : t.collab.totalExpense}
                      :
                    </span>
                    <span className="font-mono text-sm font-bold text-circle-success dark:text-circle-dark-success">
                      {formatVnd(sheetSummary.totalVnd || 0)}
                    </span>
                  </div>
                )}
                {activeSheet?.templateType === 'expense' &&
                  (sheetSummary.splitPerPerson || 0) > 0 && (
                  <div className="flex items-center gap-2 border-l border-circle-hairline pl-4 dark:border-white/12">
                    <span className="text-circle-slate dark:text-circle-dark-muted">
                      {t.collab.perPerson}:
                    </span>
                    <span className="font-mono font-bold text-circle-charcoal dark:text-circle-dark-text">
                      {formatVnd(sheetSummary.splitPerPerson || 0)}
                    </span>
                  </div>
                )}
                {activeSheet?.templateType === 'trip' && (
                  <div className="flex items-center gap-2 border-l border-circle-hairline pl-4 dark:border-white/12">
                    <span className="text-circle-slate dark:text-circle-dark-muted">
                      {t.collab.perPerson}:
                    </span>
                    <span className="font-mono font-bold text-circle-charcoal dark:text-circle-dark-text">
                      {formatVnd(tripExpectedPerPerson)}
                    </span>
                  </div>
                )}
                {(sheetSummary.totalCheckboxes || 0) > 0 && (
                  <div className="flex items-center gap-2.5 border-l border-circle-hairline pl-4 dark:border-white/12">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-circle-hairline dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-circle-primary transition-all duration-300"
                        style={{ width: `${sheetSummary.completionPercent || 0}%` }}
                      />
                    </div>
                    <span className="text-circle-slate dark:text-circle-dark-muted">
                      {sheetSummary.completedCheckboxes || 0}/{sheetSummary.totalCheckboxes || 0} (
                      {sheetSummary.completionPercent || 0}%)
                    </span>
                  </div>
                )}
              </div>
              {activeSheet?.templateType === 'expense' ? (
                <ExpenseSettlementDetailsButton
                  circleId={circleId}
                  sheet={activeSheet}
                  members={expenseMembers}
                  className="hidden min-h-11 shrink-0 items-center gap-2 text-xs font-semibold text-circle-primary hover:text-circle-sage dark:hover:text-circle-dark-primary sm:inline-flex"
                />
              ) : activeSheet?.templateType === 'trip' ? (
                <button
                  type="button"
                  onClick={handleOpenOrCreateTripFund}
                  disabled={isCreatingTripFund}
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-circle-primary px-4 text-xs font-semibold text-circle-charcoal transition-colors hover:bg-circle-sage disabled:opacity-50"
                >
                  {isCreatingTripFund ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wallet className="h-4 w-4" strokeWidth={2} />
                  )}
                  {t.collab.createTripFund}
                </button>
              ) : (
                <div className="hidden shrink-0 text-xs text-circle-slate dark:text-circle-dark-muted sm:block">
                  {activeSheet?.rows.length || 0} {t.collab.rowsCount.replace('{count}', '')}
                </div>
              )}
            </div>

          </div>
        )}

        {/* Modal: Add Column with Preset Choices */}
        {isAddColumnModalOpen && (
          <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
            onClick={(e) => e.target === e.currentTarget && setIsAddColumnModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
          >
            <div className="glass-sheet rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {t.collab.addColumn}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddColumnModalOpen(false)}
                  className="p-1 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white"
                  aria-label={t.common.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Preset Column Choices Grid */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-2">
                  {t.collab.presetColumnsLabel || 'Mẫu cột có sẵn'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_COLUMNS.map((preset) => {
                    const isSelected = selectedPresetId === preset.id;
                    const presetLabel = locale === 'vi' ? preset.defaultTitle : preset.enTitle;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all active:scale-95 text-xs font-semibold ${
                          isSelected
                            ? 'border-circle-primary bg-circle-primary/10 text-circle-primary dark:text-circle-dark-primary shadow-xs'
                            : 'border-circle-hairline dark:border-circle-dark-border text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-hover'
                        }`}
                      >
                        <span className={isSelected ? 'text-circle-primary' : 'text-circle-slate'}>
                          {getPresetIcon(preset.iconName)}
                        </span>
                        <span className="truncate">{presetLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleAddColumn} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-1.5">
                    {t.collab.newColumnTitlePrompt}
                  </label>
                  <input
                    type="text"
                    value={newColumnTitle}
                    onChange={(e) => setNewColumnTitle(e.target.value)}
                    placeholder={t.collab.columnTitlePlaceholder}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-circle-hairline dark:border-circle-dark-border bg-white dark:bg-circle-dark-bg text-circle-charcoal dark:text-circle-dark-text text-sm outline-none focus:border-circle-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-1.5">
                    {getUiExt(locale).columnDataType}
                  </label>
                  <select
                    value={newColumnType}
                    onChange={(e) => setNewColumnType(e.target.value as SheetColumnType)}
                    className="w-full px-3 py-2 rounded-xl border border-circle-hairline dark:border-circle-dark-border bg-white dark:bg-circle-dark-bg text-circle-charcoal dark:text-circle-dark-text text-sm outline-none focus:border-circle-primary"
                  >
                    <option value="text">Văn bản (Text)</option>
                    <option value="member">Thành viên (Member Assignee)</option>
                    <option value="currency">Số tiền (VND Currency)</option>
                    <option value="checkbox">Hộp kiểm (Checkbox)</option>
                    <option value="status">Trạng thái (Status)</option>
                  </select>
                </div>

                {modalError && (
                  <div className="flex items-center gap-1.5 rounded-xl bg-circle-danger/10 border border-circle-danger/20 px-3 py-2 text-xs text-circle-danger dark:text-circle-dark-danger">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddColumnModalOpen(false)}
                    className="px-4 h-9 text-xs sm:text-sm font-bold text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-hover rounded-full transition-all active:scale-95 cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={addColumnMutation.isPending}
                    className="px-5 h-9 text-xs sm:text-sm font-bold bg-circle-primary hover:bg-circle-sage text-circle-charcoal rounded-full shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {addColumnMutation.isPending ? t.common.loading : t.collab.addColumn}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Edit Column (Rename / Change Type) */}
        {editingColumn && (
          <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
            onClick={(e) => e.target === e.currentTarget && setEditingColumn(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
          >
            <div className="glass-sheet rounded-2xl w-full max-w-sm max-h-[90vh] overflow-y-auto p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {t.collab.editColumnTitle || 'Chỉnh sửa cột'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingColumn(null)}
                  className="p-1 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white"
                  aria-label={t.common.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveColumnEdit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-1.5">
                    {t.collab.newColumnTitlePrompt}
                  </label>
                  <input
                    type="text"
                    value={editingColumn.title}
                    onChange={(e) =>
                      setEditingColumn((prev) => (prev ? { ...prev, title: e.target.value } : null))
                    }
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-circle-hairline dark:border-circle-dark-border bg-white dark:bg-circle-dark-bg text-circle-charcoal dark:text-circle-dark-text text-sm outline-none focus:border-circle-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-1.5">
                    {getUiExt(locale).columnDataType}
                  </label>
                  <select
                    value={editingColumn.type}
                    onChange={(e) =>
                      setEditingColumn((prev) =>
                        prev ? { ...prev, type: e.target.value as SheetColumnType } : null,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-circle-hairline dark:border-circle-dark-border bg-white dark:bg-circle-dark-bg text-circle-charcoal dark:text-circle-dark-text text-sm outline-none focus:border-circle-primary"
                  >
                    <option value="text">Văn bản (Text)</option>
                    <option value="member">Thành viên (Member Assignee)</option>
                    <option value="currency">Số tiền (VND Currency)</option>
                    <option value="checkbox">Hộp kiểm (Checkbox)</option>
                    <option value="status">Trạng thái (Status)</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingColumn(null)}
                    className="px-4 h-9 text-xs sm:text-sm font-bold text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-hover rounded-full transition-all active:scale-95 cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={updateColumnMutation.isPending}
                    className="px-5 h-9 text-xs sm:text-sm font-bold bg-circle-primary hover:bg-circle-sage text-circle-charcoal rounded-full shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {updateColumnMutation.isPending ? t.common.loading : t.common.save}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {memberPicker &&
          createPortal(
            <MemberSelectionPopover
              picker={memberPicker}
              members={expenseMembers}
              isLoadingMembers={isLoadingMembers}
              isMembersError={isMembersError}
              isSaving={isSavingParticipants}
              labels={{
                singleTitle: t.collab.selectMemberPrompt,
                allMembersLabel: t.collab.allMembersLabel,
                unassignedLabel: t.collab.unassignedMember,
                save: t.common.save,
                cancel: t.common.cancel,
                loading: t.collab.expenseMembersLoading,
                loadError: t.collab.expenseMembersLoadError,
                retry: t.collab.retryExpenseMembers,
                empty: t.collab.expenseMembersEmpty,
              }}
              popoverRef={memberPickerRef}
              onClose={closeMemberPicker}
              onSelectSingle={handleSelectMember}
              onSelectAll={selectAllMemberPickerOptions}
              onToggle={toggleMemberPickerSelection}
              onSave={saveMemberPickerSelection}
              onRetry={() => void refetchMembers()}
            />,
            document.body,
          )}
        {confirmModalElement}
      </div>
    );
  }

  // =========================================================================
  // VIEW: LIST OF PLANNING SHEETS (GRID CARDS)
  // =========================================================================
  return (
    <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
      {/* Floating Top Controls */}
      <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-20 flex flex-col items-center gap-2 px-4 md:px-6">
        <div className="w-full flex justify-end">
          <Pill
            variant="primary"
            className="pointer-events-auto px-4"
            onClick={() => {
              setModalError(null);
              setNewSheetTitle('');
              setSelectedTemplate('custom');
              setIsCreateModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>{t.collab.createSheet}</span>
          </Pill>
        </div>
      </div>

      {/* Sheet Grid Cards */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-28 lg:pt-20 pb-12">
        {planningError && (
          <div className="mb-4 max-w-5xl mx-auto flex items-center justify-between gap-2 rounded-2xl border border-circle-danger/30 bg-circle-danger/10 px-4 py-2.5 text-xs font-medium text-circle-danger dark:text-circle-dark-danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{planningError}</span>
            </div>
            <button type="button" onClick={() => setPlanningError(null)} className="p-1">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {isLoadingSheets ? (
          <div className="h-64 flex items-center justify-center">
            <LoadingIndicator label={t.common.loading} size="lg" />
          </div>
        ) : sheets.length === 0 ? (
          <div className="h-80 max-w-3xl mx-auto flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-circle-hairline dark:border-circle-dark-border rounded-3xl bg-white/70 dark:bg-circle-dark-canvas/70">
            <Table className="w-10 h-10 text-circle-sage dark:text-circle-dark-primary opacity-75 mb-4" />
            <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text mb-1">
              {t.collab.sheetEmptyTitle}
            </h3>
            <p className="text-xs text-circle-slate dark:text-circle-dark-muted max-w-sm mb-5">
              {t.collab.sheetEmptyDesc}
            </p>
            <button
              type="button"
              onClick={() => {
                setModalError(null);
                setNewSheetTitle('');
                setSelectedTemplate('custom');
                setIsCreateModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-5 h-9 rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal text-xs sm:text-sm font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.collab.createFirstSheet}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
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
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                  key={sheet.id}
                  onClick={() => setSelectedSheetId(sheet.id)}
                  className="relative p-5 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas hover:shadow-md hover:border-circle-sage/50 dark:hover:border-circle-dark-primary/50 transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text hover:text-circle-sage dark:hover:text-circle-dark-primary transition-colors mb-3">
                      {sheet.title}
                    </h3>

                    {sheetParticipants.length > 0 && (
                      <div
                        role="group"
                        aria-label={participantCountLabel}
                        className="mb-3 flex items-center gap-2"
                      >
                        <div className="flex items-center -space-x-2">
                          {sheetParticipants.slice(0, 4).map((member) => {
                            const displayName =
                              member.nickname ||
                              member.user?.profile?.displayName ||
                              t.collab.memberDefault;
                            const avatarUrl = member.user?.profile?.avatarUrl;

                            return (
                              <Avatar
                                key={member.userId}
                                name={displayName}
                                src={avatarUrl}
                                size={28}
                                variant="user"
                                title={displayName}
                                className="border-2 border-white dark:border-circle-dark-canvas"
                              />
                            );
                          })}
                        </div>
                        <span className="text-[11px] font-medium text-circle-slate dark:text-circle-dark-muted">
                          {participantCountLabel}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-circle-hairline/70 dark:border-circle-dark-border/60 flex items-center justify-between text-[11px] text-circle-slate dark:text-circle-dark-muted">
                    <span>
                      {sheet.creator?.user?.profile?.displayName || t.collab.memberDefault}
                    </span>
                    <span>
                      {new Date(sheet.createdAt).toLocaleDateString(
                        locale === 'vi' ? 'vi-VN' : 'en-US',
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Create Sheet with Template Picker */}
      {isCreateModalOpen && (
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
          onClick={(e) => e.target === e.currentTarget && !createSheetMutation.isPending && setIsCreateModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline p-6 shadow-2xl animate-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline mb-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-5 h-5 text-circle-sage dark:text-circle-primary shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {t.collab.createSheet}
                  </h3>
                  <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">
                    {t.collab.selectTemplate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                disabled={createSheetMutation.isPending}
                className="p-1 rounded-lg text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-circle-danger/10 border border-circle-danger/20 px-3 py-2 text-xs font-medium text-circle-danger dark:text-circle-dark-danger shrink-0">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form
              id="create-planning-sheet-form"
              onSubmit={handleCreateSheet}
              className="flex flex-col flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-3.5 pr-1 pb-2"
            >
              {/* Template Picker Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {templateCards.map((card) => {
                  const Icon = card.icon;
                  const isSelected = selectedTemplate === card.type;
                  return (
                    <button
                      key={card.type}
                      type="button"
                      onClick={() => {
                        if (modalError) setModalError(null);
                        const currentTitle = newSheetTitle.trim();
                        if (isSelected) {
                          setSelectedTemplate('custom');
                          if (currentTitle === getTemplateDefaultTitle(card.type)) {
                            setNewSheetTitle('');
                          }
                          return;
                        }
                        setSelectedTemplate(card.type);
                        if (
                          !currentTitle ||
                          currentTitle === getTemplateDefaultTitle(selectedTemplate)
                        ) {
                          setNewSheetTitle(getTemplateDefaultTitle(card.type));
                        }
                      }}
                      className={`p-3 rounded-xl border text-left transition-all active:scale-98 flex items-start gap-2.5 cursor-pointer ${
                        isSelected
                          ? 'border-circle-primary bg-circle-primary/10 shadow-xs'
                          : 'border-circle-hairline dark:border-circle-dark-border hover:bg-circle-wash dark:hover:bg-circle-dark-hover'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          isSelected
                            ? 'text-circle-sage dark:text-circle-dark-primary'
                            : 'text-circle-slate dark:text-circle-dark-muted'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
                          {card.title}
                        </p>
                        <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted line-clamp-2 mt-0.5 leading-snug">
                          {card.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Group 1: Sheet Title */}
              <div className="rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 overflow-hidden">
                <input
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => {
                    if (modalError) setModalError(null);
                    setNewSheetTitle(e.target.value);
                  }}
                  placeholder={
                    selectedTemplate === 'custom'
                      ? t.collab.sheetTitlePlaceholder
                      : getTemplateDefaultTitle(selectedTemplate) || t.collab.sheetTitlePlaceholder
                  }
                  className="w-full px-3.5 py-3 bg-transparent text-circle-charcoal dark:text-circle-dark-text text-sm font-medium placeholder:text-circle-slate/60 outline-none"
                />
              </div>

              {/* Group 2: Column builder */}
              <div className="rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 divide-y divide-circle-hairline dark:divide-circle-dark-hairline overflow-hidden">
                <div className="px-3.5 py-2">
                  <span className="text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted">
                    {t.collab.createSheetColumnsLabel}
                  </span>
                </div>
                <div className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">
                  {draftColumns.map((col, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 pr-2">
                      <input
                        type="text"
                        value={col.title}
                        placeholder={t.collab.columnNamePlaceholder}
                        onChange={(e) => {
                          if (modalError) setModalError(null);
                          setColumnsDirty(true);
                          setDraftColumns((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c)),
                          );
                        }}
                        className="flex-1 min-w-0 px-3.5 py-2.5 bg-transparent text-circle-charcoal dark:text-circle-dark-text text-xs placeholder:text-circle-slate/60 outline-none"
                      />
                      <select
                        value={col.type}
                        aria-label={getUiExt(locale).columnDataType}
                        onChange={(e) => {
                          setColumnsDirty(true);
                          setDraftColumns((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, type: e.target.value as SheetColumnType } : c,
                            ),
                          );
                        }}
                        className="px-2 py-1 rounded-lg border border-circle-hairline dark:border-circle-dark-border bg-white dark:bg-circle-dark-bg text-circle-charcoal dark:text-circle-dark-text text-xs outline-none focus:border-circle-primary"
                      >
                        {SHEET_COLUMN_TYPES.map((typeValue) => {
                          const labelMap: Record<SheetColumnType, string> = {
                            text: t.collab.columnTypeText,
                            member: t.collab.columnTypeMember,
                            currency: t.collab.columnTypeCurrency,
                            checkbox: t.collab.columnTypeCheckbox,
                            status: t.collab.columnTypeStatus,
                          };
                          return (
                            <option key={typeValue} value={typeValue}>
                              {labelMap[typeValue]}
                            </option>
                          );
                        })}
                      </select>
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={t.collab.moveColumnUp}
                        onClick={() => {
                          setColumnsDirty(true);
                          setDraftColumns((prev) => {
                            const next = [...prev];
                            [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                            return next;
                          });
                        }}
                        className="p-1 text-circle-slate dark:text-circle-dark-muted disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftColumns.length - 1}
                        aria-label={t.collab.moveColumnDown}
                        onClick={() => {
                          setColumnsDirty(true);
                          setDraftColumns((prev) => {
                            const next = [...prev];
                            [next[idx + 1], next[idx]] = [next[idx]!, next[idx + 1]!];
                            return next;
                          });
                        }}
                        className="p-1 text-circle-slate dark:text-circle-dark-muted disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={draftColumns.length <= 1}
                        aria-label={t.common.delete}
                        onClick={() => {
                          setColumnsDirty(true);
                          setDraftColumns((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="p-1 text-circle-slate hover:text-circle-danger dark:text-circle-dark-muted disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setColumnsDirty(true);
                    setDraftColumns((prev) => [...prev, { title: '', type: 'text' as SheetColumnType }]);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold text-circle-sage dark:text-circle-dark-primary hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/60 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {t.collab.addColumnDraft}
                </button>
              </div>
            </form>

            {/* Footer */}
            <div className="flex justify-end gap-2.5 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline mt-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                disabled={createSheetMutation.isPending}
                className="px-4 h-9 text-xs sm:text-sm font-semibold text-circle-slate dark:text-circle-dark-muted hover:bg-black/[0.04] dark:hover:bg-white/[0.06] rounded-full transition-all active:scale-95 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                form="create-planning-sheet-form"
                disabled={createSheetMutation.isPending}
                className="px-5 h-9 text-xs sm:text-sm font-semibold bg-circle-primary hover:bg-circle-sage text-circle-charcoal rounded-full shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {createSheetMutation.isPending ? t.common.loading : t.common.create}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Confirmation Modal */}
      {confirmModalElement}
    </div>
  );
};
