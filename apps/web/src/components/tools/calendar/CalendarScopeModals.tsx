'use client';

import React, { useMemo } from 'react';
import { CalendarEventEntity } from '@circle/types';
import { formatDateOnly, parseEventRecurrence } from '@circle/shared';
import { ActionChoiceModal, ActionChoiceOption } from '../../ui/ActionChoiceModal';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { useLanguageStore } from '../../../stores/language.store';

export type CalendarScope = 'this' | 'future' | 'all';

export interface CalendarEventModalState {
  isOpen: boolean;
  event: CalendarEventEntity | null;
  occDate: Date | null;
}

export interface CalendarScopeModalsProps {
  showScopeModal: boolean;
  onCloseScopeModal: () => void;
  hasRecurrenceRuleChanged: boolean;
  editingOccurrenceDate: Date | null;
  startTime: string;
  onSelectSaveScope: (scope: CalendarScope) => void | Promise<void>;

  deleteModalState: CalendarEventModalState;
  onCloseDeleteModal: () => void;
  onExecuteDelete: (scope: CalendarScope) => void | Promise<void>;

  cancelModalState: CalendarEventModalState;
  onCloseCancelModal: () => void;
  onExecuteCancel: (scope: CalendarScope) => void | Promise<void>;

  restoreModalState: CalendarEventModalState;
  onCloseRestoreModal: () => void;
  onExecuteRestore: (scope: 'this' | 'all') => void | Promise<void>;

  pollScopeState: { isOpen: boolean; occDate: Date } | null;
  isApplyingPollScope: boolean;
  onClosePollScopeModal: () => void;
  onApplyPollScope: (scope: CalendarScope) => void | Promise<void>;

  showUnsavedChangesModal: boolean;
  onCloseUnsavedChangesModal: () => void;
  onForceCloseForm: () => void;

  selectedDate: Date | null;
}

export const CalendarScopeModals: React.FC<CalendarScopeModalsProps> = ({
  showScopeModal,
  onCloseScopeModal,
  hasRecurrenceRuleChanged,
  editingOccurrenceDate,
  startTime,
  onSelectSaveScope,
  deleteModalState,
  onCloseDeleteModal,
  onExecuteDelete,
  cancelModalState,
  onCloseCancelModal,
  onExecuteCancel,
  restoreModalState,
  onCloseRestoreModal,
  onExecuteRestore,
  pollScopeState,
  isApplyingPollScope,
  onClosePollScopeModal,
  onApplyPollScope,
  showUnsavedChangesModal,
  onCloseUnsavedChangesModal,
  onForceCloseForm,
  selectedDate,
}) => {
  const t = useLanguageStore((s) => s.t);

  const saveOptions = useMemo<ActionChoiceOption[]>(() => {
    const options: ActionChoiceOption[] = [];
    if (!hasRecurrenceRuleChanged) {
      options.push({
        id: 'this',
        title: 'Chỉ lần này',
        description: `Chỉ thay đổi riêng ngày ${editingOccurrenceDate ? formatDateOnly(editingOccurrenceDate) : ''}, các lần khác giữ nguyên.`,
        isDefault: true,
      });
    }
    options.push({
      id: 'future',
      title: 'Lần này và các lần tiếp theo',
      description: hasRecurrenceRuleChanged
        ? `Áp dụng chu kỳ lặp mới từ ngày ${startTime ? formatDateOnly(new Date(startTime)) : ''} trở đi (các lần trước đó giữ nguyên lịch cũ).`
        : `Cập nhật thông tin (tên, địa điểm, ghi chú) từ ngày ${startTime ? formatDateOnly(new Date(startTime)) : ''} trở đi, chu kỳ lặp được giữ nguyên 100%.`,
      isDefault: hasRecurrenceRuleChanged,
    });
    options.push({
      id: 'all',
      title: 'Tất cả các lần',
      description: 'Cập nhật toàn bộ các lần diễn ra trong chuỗi lặp lại.',
    });
    return options;
  }, [hasRecurrenceRuleChanged, editingOccurrenceDate, startTime]);

  const deleteInfo = useMemo(() => {
    const ev = deleteModalState.event;
    if (!deleteModalState.isOpen || !ev) return null;
    const occD = deleteModalState.occDate || selectedDate || new Date(ev.startTime);
    const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
    const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');
    const options: ActionChoiceOption[] = [
      {
        id: 'this',
        title: 'Chỉ xóa lần này',
        description: `Ẩn sự kiện vào ngày ${formatDateOnly(occD)}. Các lần khác vẫn hiển thị bình thường.`,
        variant: 'danger',
        isDefault: true,
      },
      {
        id: 'future',
        title: 'Xóa lần này và các lần tiếp theo',
        description: `Ngừng chuỗi lặp lại từ ngày ${formatDateOnly(occD)} trở đi.`,
        variant: 'danger',
      },
      {
        id: 'all',
        title: 'Xóa tất cả các lần',
        description: 'Xóa vĩnh viễn toàn bộ chuỗi sự kiện khỏi lịch nhóm.',
        variant: 'danger',
      },
    ];
    return { isRecurring, options };
  }, [deleteModalState, selectedDate]);

  const cancelInfo = useMemo(() => {
    const ev = cancelModalState.event;
    if (!cancelModalState.isOpen || !ev) return null;
    const occD = cancelModalState.occDate || selectedDate || new Date(ev.startTime);
    const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
    const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');
    const options: ActionChoiceOption[] = [
      {
        id: 'this',
        title: 'Chỉ hủy lần này',
        description: `Đánh dấu đã hủy cho ngày ${formatDateOnly(occD)}. Lịch hẹn vẫn lưu lại để nhóm theo dõi.`,
        isDefault: true,
      },
      {
        id: 'future',
        title: 'Hủy lần này và các lần tiếp theo',
        description: `Đánh dấu đã hủy từ ngày ${formatDateOnly(occD)} trở đi.`,
      },
      {
        id: 'all',
        title: 'Hủy tất cả các lần',
        description: 'Đánh dấu đã hủy cho toàn bộ chuỗi sự kiện.',
      },
    ];
    return { isRecurring, options };
  }, [cancelModalState, selectedDate]);

  const restoreInfo = useMemo(() => {
    const ev = restoreModalState.event;
    if (!restoreModalState.isOpen || !ev) return null;
    const occD = restoreModalState.occDate || selectedDate || new Date(ev.startTime);
    const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
    const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');
    const options: ActionChoiceOption[] = [
      {
        id: 'this',
        title: 'Chỉ khôi phục lần này',
        description: `Khôi phục lịch hẹn cho ngày ${formatDateOnly(occD)}. Lịch hẹn sẽ hoạt động bình thường trở lại.`,
        isDefault: true,
      },
      {
        id: 'all',
        title: 'Khôi phục tất cả các lần',
        description: 'Khôi phục trạng thái hoạt động cho toàn bộ chuỗi sự kiện.',
      },
    ];
    return { isRecurring, options };
  }, [restoreModalState, selectedDate]);

  const pollScopeOptions = useMemo<ActionChoiceOption[]>(() => {
    if (!pollScopeState?.isOpen) return [];
    return [
      {
        id: 'this',
        title: 'Chỉ lần này',
        description: `Chỉ áp dụng phản hồi cho riêng ngày ${formatDateOnly(pollScopeState.occDate)}, các lần khác giữ nguyên.`,
        isDefault: true,
      },
      {
        id: 'future',
        title: 'Lần này và các lần tiếp theo',
        description: `Áp dụng phản hồi từ ngày ${formatDateOnly(pollScopeState.occDate)} trở đi.`,
      },
      {
        id: 'all',
        title: 'Tất cả các lần',
        description: 'Cập nhật phản hồi cho toàn bộ các lần diễn ra trong chuỗi lặp lại.',
      },
    ];
  }, [pollScopeState]);

  return (
    <>
      <ActionChoiceModal
        isOpen={Boolean(pollScopeState?.isOpen)}
        onClose={onClosePollScopeModal}
        title="Bạn muốn áp dụng thay đổi như thế nào ?"
        options={pollScopeOptions}
        defaultSelectedId="this"
        confirmVariant="default"
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.close}
        isLoading={isApplyingPollScope}
        onConfirm={async (selectedId) => {
          await onApplyPollScope(selectedId as CalendarScope);
        }}
      />

      <ConfirmModal
        isOpen={showUnsavedChangesModal}
        onClose={onCloseUnsavedChangesModal}
        onConfirm={onForceCloseForm}
        title="Thay đổi chưa lưu"
        description="Bạn muốn bỏ nội dung chỉnh sửa hay tiếp tục chỉnh sửa?"
        confirmLabel="Bỏ nội dung chỉnh sửa"
        cancelLabel="Tiếp tục chỉnh sửa"
        variant="warning"
      />

      <ActionChoiceModal
        isOpen={showScopeModal}
        onClose={onCloseScopeModal}
        title="Bạn muốn áp dụng thay đổi như thế nào ?"
        options={saveOptions}
        defaultSelectedId={hasRecurrenceRuleChanged ? 'future' : 'this'}
        confirmVariant="default"
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.close}
        onConfirm={async (selectedId) => {
          onCloseScopeModal();
          await onSelectSaveScope(selectedId as CalendarScope);
        }}
      />

      {deleteInfo?.isRecurring ? (
        <ActionChoiceModal
          isOpen={deleteModalState.isOpen}
          onClose={onCloseDeleteModal}
          title="Xóa sự kiện lặp lại"
          description="Bạn muốn xóa sự kiện này cho lần diễn ra này, các lần tiếp theo hay tất cả các lần?"
          options={deleteInfo.options}
          defaultSelectedId="this"
          confirmVariant="danger"
          confirmLabel={t.common.delete}
          cancelLabel={t.common.close}
          onConfirm={async (selectedId) => {
            await onExecuteDelete(selectedId as CalendarScope);
          }}
        />
      ) : (
        <ConfirmModal
          isOpen={Boolean(deleteInfo)}
          onClose={onCloseDeleteModal}
          onConfirm={() => onExecuteDelete('all')}
          title="Xóa vĩnh viễn sự kiện"
          description="Bạn có chắc chắn muốn xóa vĩnh viễn sự kiện này khỏi lịch nhóm?"
          confirmLabel="Xác nhận xóa"
          cancelLabel={t.common.close}
          variant="danger"
        />
      )}

      {cancelInfo?.isRecurring ? (
        <ActionChoiceModal
          isOpen={cancelModalState.isOpen}
          onClose={onCloseCancelModal}
          title="Hủy sự kiện lặp lại"
          description="Bạn muốn hủy sự kiện này cho lần diễn ra này, các lần tiếp theo hay tất cả các lần?"
          options={cancelInfo.options}
          defaultSelectedId="this"
          confirmVariant="default"
          confirmLabel="Xác nhận hủy"
          cancelLabel={t.common.close}
          onConfirm={async (selectedId) => {
            await onExecuteCancel(selectedId as CalendarScope);
          }}
        />
      ) : (
        <ConfirmModal
          isOpen={Boolean(cancelInfo)}
          onClose={onCloseCancelModal}
          onConfirm={() => onExecuteCancel('all')}
          title="Hủy lịch hẹn"
          description="Bạn có chắc chắn muốn hủy lịch hẹn này? Sự kiện sẽ được đánh dấu [Đã hủy] và giữ lại trên lịch nhóm."
          confirmLabel="Xác nhận hủy"
          cancelLabel={t.common.back}
          variant="warning"
        />
      )}

      {restoreInfo?.isRecurring ? (
        <ActionChoiceModal
          isOpen={restoreModalState.isOpen}
          onClose={onCloseRestoreModal}
          title="Khôi phục sự kiện lặp lại"
          description="Bạn muốn khôi phục sự kiện này cho lần diễn ra này hay khôi phục tất cả các lần?"
          options={restoreInfo.options}
          defaultSelectedId="this"
          confirmVariant="default"
          confirmLabel="Xác nhận khôi phục"
          cancelLabel={t.common.close}
          onConfirm={async (selectedId) => {
            await onExecuteRestore(selectedId as 'this' | 'all');
          }}
        />
      ) : (
        <ConfirmModal
          isOpen={Boolean(restoreInfo)}
          onClose={onCloseRestoreModal}
          onConfirm={() => onExecuteRestore('all')}
          title="Khôi phục lịch hẹn"
          description="Bạn có chắc chắn muốn khôi phục lịch hẹn này? Lịch hẹn sẽ hoạt động bình thường trở lại."
          confirmLabel="Xác nhận khôi phục"
          cancelLabel={t.common.back}
          variant="primary"
        />
      )}
    </>
  );
};
