'use client';

import { useQueryClient } from '@tanstack/react-query';

import React, { useState, useRef, useEffect, useMemo, useDeferredValue } from 'react';
import {
  Image as ImageIcon,
  Play,
  Plus,
  Trash2,
  Download,
  X,
  ChevronLeft,
  ChevronDown,
  Calendar,
  FolderOpen,
  UploadCloud,
  Loader2,
  AlertCircle,
  Link2,
  FileText,
  Globe,
  Copy,
  Check,
  ExternalLink,
  Search,
  Filter,
  Camera,
  User,
  Pencil,
  CheckSquare,
  ChevronRight,
  MoreVertical,
  MessageSquare,
  EyeOff,
} from 'lucide-react';
import { evictMediaHubAfterAccessError, findMediaHubPreview, isMediaHubAccessError, isMediaHubDateWithinRange, mediaHubDateBounds, mediaHubKind, type MediaHubFileType } from '@circle/shared';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import { useRouter } from 'next/navigation';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { useRecallMessageMutation } from '../../hooks/use-chat-queries';
import { hiddenMessagesStorageKey, useLocallyHiddenItems } from '../../hooks/use-locally-hidden-items';
import { MediaPreviewModal, downloadFileToDevice } from '../ui/MediaPreviewModal';
import {
  useAlbumsQuery,
  useAlbumDetailQuery,
  useCreateAlbumMutation,
  useUpdateAlbumMutation,
  useDeleteAlbumMutation,
  useAddPhotosMutation,
  useDeletePhotoMutation,
  useMediaHubQuery,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';
import { useAuth } from '../../context/AuthContext';
import { useUploadMedia } from '../../hooks/use-upload-media';
import { ConfirmModal } from '../ui/ConfirmModal';

function HubMediaThumbnail({ url, video, label, playLabel }: { url: string; video: boolean; label: string; playLabel: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!video || !container.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { rootMargin: '120px' });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [video]);
  if (!video) return <img src={url} alt={label} loading="lazy" className="h-full w-full object-cover" />;
  return (
    <div ref={container} className="relative h-full w-full" role="img" aria-label={playLabel}>
      {visible && <video src={`${url}#t=0.1`} muted playsInline preload="metadata" className="h-full w-full object-cover" />}
      <Play className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-md" />
    </div>
  );
}

interface CircleAlbumsViewProps {
  circleId: string;
}

type HubTab = 'media' | 'links' | 'files';

interface HubPreviewItem {
  id: string;
  messageId?: string | null;
  channelId?: string | null;
  senderId?: string | null;
  url: string;
  mediaKind?: 'image' | 'video';
  fileName?: string | null;
  fileSize?: number | null;
  senderName?: string | null;
  senderAvatar?: string | null;
  sentAt?: string | Date | null;
}

export type FileTypeFilter = MediaHubFileType;

// =========================================================================
// SUBCOMPONENT: MEDIA ITEM ACTION MENU (3-DOTS POPUP)
// =========================================================================
interface MediaItemActionMenuProps {
  type: 'media' | 'link' | 'file';
  onCopy?: () => void;
  onViewOriginal?: () => void;
  onDownload?: () => void;
  onDeleteForMe: () => void;
  onRecall?: () => void;
  onClose: () => void;
  t: any;
}

const MediaItemActionMenu: React.FC<MediaItemActionMenuProps> = ({
  type,
  onCopy,
  onViewOriginal,
  onDownload,
  onDeleteForMe,
  onRecall,
  onClose,
  t,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      onClick={(e) => e.stopPropagation()}
      className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline dark:border-circle-dark-hairline shadow-2xl backdrop-blur-2xl py-1.5 z-40 flex flex-col text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text animate-in fade-in zoom-in-95 duration-150"
    >
      {/* 1. Sao chép (Ẩn hoàn toàn với file) */}
      {type !== 'file' && onCopy && (
        <button
          type="button"
          onClick={() => {
            onCopy();
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-left transition-colors cursor-pointer"
        >
          <Copy className="h-4 w-4 text-circle-slate dark:text-circle-dark-muted shrink-0" />
          <span>
            {type === 'link'
              ? t.collab.actionCopyLink || 'Sao chép liên kết'
              : t.collab.actionCopy || 'Sao chép'}
          </span>
        </button>
      )}

      {/* 2. Xem tin nhắn gốc */}
      {onViewOriginal && (
        <button
          type="button"
          onClick={() => {
            onViewOriginal();
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-left transition-colors cursor-pointer"
        >
          <MessageSquare className="h-4 w-4 text-circle-slate dark:text-circle-dark-muted shrink-0" />
          <span>{t.collab.actionViewOriginalMessage}</span>
        </button>
      )}

      {/* 3. Lưu về máy (Chỉ cho media và file) */}
      {(type === 'media' || type === 'file') && onDownload && (
        <button
          type="button"
          onClick={() => {
            onDownload();
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-left transition-colors cursor-pointer"
        >
          <Download className="h-4 w-4 text-circle-slate dark:text-circle-dark-muted shrink-0" />
          <span>{t.collab.actionSaveToDevice}</span>
        </button>
      )}

      <div className="my-1 border-t border-circle-hairline dark:border-circle-dark-hairline" />

      {/* 4. Xoá ở phía tôi */}
      <button
        type="button"
        onClick={() => {
          onDeleteForMe();
          onClose();
        }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-left text-circle-charcoal dark:text-circle-dark-text transition-colors cursor-pointer"
      >
        <EyeOff className="h-4 w-4 text-circle-slate dark:text-circle-dark-muted shrink-0" />
        <span>{t.collab.actionDeleteForMe}</span>
      </button>

      {/* 5. Thu hồi */}
      {onRecall && (
        <button
          type="button"
          onClick={() => {
            onRecall();
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-left transition-colors cursor-pointer"
        >
          <Trash2 className="h-4 w-4 text-rose-500 shrink-0" />
          <span>{t.collab.actionRecall}</span>
        </button>
      )}
    </div>
  );
};

// =========================================================================
// SUBCOMPONENT: FILE TYPE FILTER POPOVER
// =========================================================================
interface FileTypeFilterPopoverProps {
  selectedFileType: FileTypeFilter;
  onSelectFileType: (type: FileTypeFilter) => void;
  label: string;
  labels: Record<FileTypeFilter, string>;
  clearTitle?: string;
}

const FileTypeFilterPopover: React.FC<FileTypeFilterPopoverProps> = ({
  selectedFileType,
  onSelectFileType,
  label,
  labels,
  clearTitle = 'Xóa bộ lọc',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const fileTypeOptions: { value: FileTypeFilter; label: string }[] = [
    { value: 'PDF', label: labels.PDF },
    { value: 'WORD', label: labels.WORD },
    { value: 'EXCEL', label: labels.EXCEL },
    { value: 'CANVA', label: labels.CANVA },
    { value: 'ARCHIVES', label: labels.ARCHIVES },
    { value: 'OTHER', label: labels.OTHER },
  ];

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`h-9 w-[100px] px-2.5 rounded-full inline-flex items-center justify-between gap-1 text-xs font-semibold backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary dark:hover:text-circle-primary transition-all active:scale-95 cursor-pointer shrink-0 ${
          selectedFileType !== 'ALL'
            ? 'ring-1.5 ring-circle-primary text-circle-primary'
            : ''
        }`}
        title={label}
      >
        <span className="whitespace-nowrap">
          {selectedFileType !== 'ALL' ? labels[selectedFileType] : label}
        </span>

        {selectedFileType !== 'ALL' ? (
          <span
            role="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectFileType('ALL');
            }}
            className="p-0.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate hover:text-rose-500"
            title={clearTitle}
          >
            <X className="h-3.5 w-3.5 shrink-0" />
          </span>
        ) : (
          <ChevronDown
            className={`h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0 transition-transform ${
              isOpen ? 'rotate-180 text-circle-primary' : ''
            }`}
          />
        )}
      </button>

      {isOpen && (
        <div className="pointer-events-auto absolute right-0 mt-2 w-44 rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150 select-none">
          <div className="space-y-0.5">
            {fileTypeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onSelectFileType(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  selectedFileType === opt.value
                    ? 'bg-circle-primary/10 text-circle-primary font-bold'
                    : 'text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                }`}
              >
                <span>{opt.label}</span>
                {selectedFileType === opt.value && (
                  <Check className="h-3.5 w-3.5 text-circle-primary shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// SUBCOMPONENT: SENDER FILTER POPOVER
// =========================================================================
interface SenderFilterPopoverProps {
  senders: { id: string; name: string; avatarUrl?: string | null }[];
  selectedSenderId: string;
  onSelectSenderId: (id: string) => void;
  label: string;
  searchPlaceholder?: string;
  noMemberText?: string;
  clearTitle?: string;
}

const SenderFilterPopover: React.FC<SenderFilterPopoverProps> = ({
  senders,
  selectedSenderId,
  onSelectSenderId,
  label,
  searchPlaceholder = 'Tìm kiếm người gửi...',
  noMemberText = 'Không tìm thấy người gửi',
  clearTitle = 'Xóa bộ lọc',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const selectedSender = senders.find((s) => s.id === selectedSenderId);

  const filtered = senders.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`h-9 w-[110px] px-2.5 rounded-full inline-flex items-center justify-between gap-1 text-xs font-semibold backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary dark:hover:text-circle-primary transition-all active:scale-95 cursor-pointer shrink-0 ${
          selectedSenderId !== 'ALL'
            ? 'ring-1.5 ring-circle-primary text-circle-primary'
            : ''
        }`}
        title={label}
      >
        <span className="truncate max-w-[76px] font-semibold">
          {selectedSender ? selectedSender.name : label}
        </span>

        {selectedSenderId !== 'ALL' ? (
          <span
            role="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectSenderId('ALL');
            }}
            className="p-0.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate hover:text-rose-500"
            title={clearTitle}
          >
            <X className="h-3.5 w-3.5 shrink-0" />
          </span>
        ) : (
          <ChevronDown
            className={`h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0 transition-transform ${
              isOpen ? 'rotate-180 text-circle-primary' : ''
            }`}
          />
        )}
      </button>

      {isOpen && (
        <div className="pointer-events-auto absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 select-none">
          <div className="relative flex items-center mb-2 px-1">
            <Search className="absolute left-3 h-3 w-3 text-circle-slate pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-8 pl-7 pr-7 rounded-xl text-xs bg-circle-wash dark:bg-circle-dark-wash border border-transparent focus:border-circle-primary/40 text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:outline-none"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 p-0.5 text-circle-slate hover:text-circle-charcoal"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {filtered.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  onSelectSenderId(s.id);
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  selectedSenderId === s.id
                    ? 'bg-circle-primary/10 text-circle-primary font-bold'
                    : 'text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {s.avatarUrl ? (
                    <img
                      src={s.avatarUrl}
                      alt={s.name}
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-circle-primary text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                      {s.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="truncate">{s.name}</span>
                </div>
                {selectedSenderId === s.id && (
                  <Check className="h-3.5 w-3.5 text-circle-primary shrink-0" />
                )}
              </button>
            ))}

            {filtered.length === 0 && (
              <div className="px-3 py-4 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
                {noMemberText}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// SUBCOMPONENT: DATE RANGE PICKER POPOVER (INLINE ACCORDION CALENDAR)
// =========================================================================
interface DateRangePickerPopoverProps {
  dateFrom: string;
  dateTo: string;
  onDateFromChange: (val: string) => void;
  onDateToChange: (val: string) => void;
  label: string;
  fromPlaceholder?: string;
  toPlaceholder?: string;
  locale?: string;
  clearTitle?: string;
}

const DateRangePickerPopover: React.FC<DateRangePickerPopoverProps> = ({
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  label,
  fromPlaceholder = 'Từ ngày',
  toPlaceholder = 'Đến ngày',
  locale = 'vi',
  clearTitle = 'Xóa bộ lọc',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeField, setActiveField] = useState<'from' | 'to'>('from');
  const [draftFrom, setDraftFrom] = useState(dateFrom);
  const [draftTo, setDraftTo] = useState(dateTo);
  const containerRef = useRef<HTMLDivElement>(null);

  // Month navigation view date
  const [viewDate, setViewDate] = useState<Date>(() => {
    if (dateFrom) {
      const parts = dateFrom.split('-').map(Number);
      if (parts.length === 3) return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return new Date();
  });

  const handleOpenToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setDraftFrom(dateFrom);
        setDraftTo(dateTo);
        setActiveField('from');
        const activeDate = dateFrom || dateTo;
        if (activeDate) {
          const parts = activeDate.split('-').map(Number);
          if (parts.length === 3) setViewDate(new Date(parts[0], parts[1] - 1, parts[2]));
        } else {
          setViewDate(new Date());
        }
      }
      return next;
    });
  };

  const handleSwitchTab = (tab: 'from' | 'to') => {
    setActiveField(tab);
    const targetDate = tab === 'from' ? draftFrom : draftTo;
    if (targetDate) {
      const parts = targetDate.split('-').map(Number);
      if (parts.length === 3) setViewDate(new Date(parts[0], parts[1] - 1, parts[2]));
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const formatDisplay = (d: string) => {
    if (!d) return '';
    const parts = d.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return d;
  };

  const formatShort = (d: string) => {
    if (!d) return '';
    const parts = d.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}`;
    return d;
  };

  const hasRange = Boolean(dateFrom || dateTo);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth() + 1;
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayIndex = (new Date(year, month - 1, 1).getDay() + 6) % 7;

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(year, month - 2, 1));
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(year, month, 1));
  };

  const pad = (n: number) => String(n).padStart(2, '0');

  const handleSelectDay = (day: number) => {
    const dayKey = `${year}-${pad(month)}-${pad(day)}`;

    if (activeField === 'from') {
      setDraftFrom(dayKey);
      if (draftTo && dayKey > draftTo) {
        setDraftTo('');
      }
      // Note: stays on 'from', does not jump to 'to'
    } else if (activeField === 'to') {
      if (draftFrom && dayKey < draftFrom) {
        setDraftFrom(dayKey);
        setDraftTo('');
      } else {
        setDraftTo(dayKey);
      }
    }
  };

  const handleDone = () => {
    onDateFromChange(draftFrom);
    onDateToChange(draftTo);
    setIsOpen(false);
  };

  const handleClearDraft = () => {
    setDraftFrom('');
    setDraftTo('');
  };

  const weekdays =
    locale === 'vi'
      ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
      : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  const displayText = useMemo(() => {
    if (dateFrom && dateTo) {
      return `${formatShort(dateFrom)} - ${formatShort(dateTo)}`;
    }
    if (dateFrom) {
      return `${locale === 'vi' ? 'Từ' : 'From'} ${formatShort(dateFrom)}`;
    }
    if (dateTo) {
      return `${locale === 'vi' ? 'Đến' : 'To'} ${formatShort(dateTo)}`;
    }
    return label;
  }, [dateFrom, dateTo, locale, label]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleOpenToggle}
        className={`h-9 w-[118px] px-2.5 rounded-full inline-flex items-center justify-between gap-1 text-xs font-semibold backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary dark:hover:text-circle-primary transition-all active:scale-95 cursor-pointer shrink-0 ${
          hasRange || isOpen
            ? 'ring-1.5 ring-circle-primary text-circle-primary'
            : ''
        }`}
        title={label}
      >
        <span className="whitespace-nowrap">{displayText}</span>

        {hasRange ? (
          <span
            role="button"
            onClick={(e) => {
              e.stopPropagation();
              onDateFromChange('');
              onDateToChange('');
              setDraftFrom('');
              setDraftTo('');
            }}
            className="p-0.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate hover:text-rose-500"
            title={clearTitle}
          >
            <X className="h-3.5 w-3.5 shrink-0" />
          </span>
        ) : (
          <ChevronDown
            className={`h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0 transition-transform ${
              isOpen ? 'rotate-180 text-circle-primary' : ''
            }`}
          />
        )}
      </button>

      {isOpen && (
        <div className="pointer-events-auto absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline shadow-xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150 select-none">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSwitchTab('from')}
              className={`flex-1 h-8 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                activeField === 'from'
                  ? 'border-circle-primary ring-1.5 ring-circle-primary bg-circle-primary/5 text-circle-primary'
                  : draftFrom
                  ? 'border-circle-hairline dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text bg-circle-wash/50 dark:bg-circle-dark-wash/50'
                  : 'border-circle-hairline dark:border-white/12 text-circle-slate dark:text-circle-dark-muted bg-circle-wash/30 dark:bg-circle-dark-wash/30'
              }`}
            >
              <span className="truncate">{draftFrom ? formatDisplay(draftFrom) : fromPlaceholder}</span>
              <Calendar className="h-3 w-3 text-circle-slate dark:text-circle-dark-muted shrink-0 ml-1" />
            </button>

            <span className="text-xs text-circle-slate font-medium shrink-0">—</span>

            <button
              type="button"
              onClick={() => handleSwitchTab('to')}
              className={`flex-1 h-8 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                activeField === 'to'
                  ? 'border-circle-primary ring-1.5 ring-circle-primary bg-circle-primary/5 text-circle-primary'
                  : draftTo
                  ? 'border-circle-hairline dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text bg-circle-wash/50 dark:bg-circle-dark-wash/50'
                  : 'border-circle-hairline dark:border-white/12 text-circle-slate dark:text-circle-dark-muted bg-circle-wash/30 dark:bg-circle-dark-wash/30'
              }`}
            >
              <span className="truncate">{draftTo ? formatDisplay(draftTo) : toPlaceholder}</span>
              <Calendar className="h-3 w-3 text-circle-slate dark:text-circle-dark-muted shrink-0 ml-1" />
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                {locale === 'vi' ? `Tháng ${pad(month)}, ${year}` : `Month ${pad(month)}, ${year}`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1 rounded-lg hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate hover:text-circle-charcoal transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1 rounded-lg hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate hover:text-circle-charcoal transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {weekdays.map((w) => (
                <div key={w} className="text-[10px] font-bold text-circle-slate dark:text-circle-dark-muted py-0.5">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {Array.from({ length: firstDayIndex }).map((_, i) => (
                <div key={`blank-${i}`} className="h-7 w-7" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dayKey = `${year}-${pad(month)}-${pad(day)}`;

                const isFrom = dayKey === draftFrom;
                const isTo = dayKey === draftTo;
                const isSelected = isFrom || isTo;
                const isInRange = Boolean(
                  draftFrom && draftTo && dayKey > draftFrom && dayKey < draftTo,
                );

                return (
                  <button
                    key={dayKey}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    className={`h-7 w-7 mx-auto rounded-full text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-circle-primary text-white font-bold shadow-xs'
                        : isInRange
                        ? 'bg-circle-primary/15 text-circle-primary font-medium'
                        : 'text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Bottom Footer with Xoá & Xong buttons */}
            <div className="mt-3 pt-2.5 border-t border-circle-hairline dark:border-circle-dark-hairline flex items-center justify-between">
              <button
                type="button"
                onClick={handleClearDraft}
                className="text-xs font-semibold text-circle-slate hover:text-rose-500 cursor-pointer transition-colors"
              >
                {locale === 'vi' ? 'Xóa' : 'Clear'}
              </button>
              <button
                type="button"
                onClick={handleDone}
                className="px-4 py-1.5 rounded-full bg-circle-primary hover:bg-circle-sage text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
              >
                {locale === 'vi' ? 'Xong' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const CircleAlbumsView: React.FC<CircleAlbumsViewProps> = ({ circleId }) => {
  const router = useRouter();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const { user } = useAuth();
  const [openPreviewMenuId, setOpenPreviewMenuId] = useState<string | null>(null);

  // 3-dots dropdown menu state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  type SourceItem = { id: string; messageId?: string | null; channelId?: string | null };
  const [pendingDeleteForMeItem, setPendingDeleteForMeItem] = useState<SourceItem | null>(null);
  const [pendingRecallItem, setPendingRecallItem] = useState<SourceItem | null>(null);
  const recallMessage = useRecallMessageMutation(undefined, circleId);
  const isRecalling = recallMessage.isPending;

  const [activeTab, setActiveTab] = useState<HubTab>('media');
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSenderId, setSelectedSenderId] = useState('ALL');
  const [selectedFileType, setSelectedFileType] = useState<FileTypeFilter>('ALL');
  const [imageSearchNotice, setImageSearchNotice] = useState<string | null>(null);

  // Date range filter state (Main view)
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Multi-select for "Tất cả file phương tiện"
  const [isMediaSelectMode, setIsMediaSelectMode] = useState(false);
  const [selectedMediaIds, setSelectedMediaIds] = useState<Set<string>>(new Set());
  const [isDownloading, setIsDownloading] = useState(false);

  // Multi-select for Album Detail
  const [isAlbumSelectMode, setIsAlbumSelectMode] = useState(false);
  const [selectedAlbumPhotoIds, setSelectedAlbumPhotoIds] = useState<Set<string>>(new Set());
  const [isDeletingPhotos, setIsDeletingPhotos] = useState(false);

  // Album Detail filter states
  const [selectedAlbumSenderId, setSelectedAlbumSenderId] = useState('ALL');
  const [albumDateFrom, setAlbumDateFrom] = useState('');
  const [albumDateTo, setAlbumDateTo] = useState('');
  const [isConfirmDeleteAlbumOpen, setIsConfirmDeleteAlbumOpen] = useState(false);
  const [isConfirmBatchDeletePhotosOpen, setIsConfirmBatchDeletePhotosOpen] = useState(false);

  // Inline rename album
  const [isEditingAlbumTitle, setIsEditingAlbumTitle] = useState(false);
  const [editingAlbumTitleValue, setEditingAlbumTitleValue] = useState('');
  const albumTitleInputRef = useRef<HTMLInputElement>(null);

  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  const [albumError, setAlbumError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [confirmDeleteAlbumId, setConfirmDeleteAlbumId] = useState<string | null>(null);
  const [pendingAlbumRecallId, setPendingAlbumRecallId] = useState<string | null>(null);
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

  const [failedUploadFiles, setFailedUploadFiles] = useState<File[]>([]);
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ completed: number; total: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewHubId, setPreviewHubId] = useState<string | null>(null);
  const closeHubPreview = () => {
    setOpenPreviewMenuId(null);
    setPreviewHubId(null);
  };

  const { data: albums = [], isLoading: isLoadingAlbums } = useAlbumsQuery(circleId);
  const { data: albumDetail, isLoading: isLoadingDetail, isError: isAlbumDetailError } = useAlbumDetailQuery(
    circleId,
    selectedAlbumId,
  );
  const hubCache = useQueryClient();
  const hubAccessScope = `${circleId}:${user?.id ?? ''}`;
  const [deniedHubScope, setDeniedHubScope] = useState<string | null>(null);
  const hubAccessBlocked = deniedHubScope === hubAccessScope;
  const deferredSearch = useDeferredValue(searchQuery);
  const {
    data: cachedHubPages, error: hubError, isLoading: isLoadingHub, isError: isMediaHubError, refetch: refetchMediaHub,
    fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError,
  } = useMediaHubQuery(circleId, {
    tab: activeTab,
    q: activeTab === 'media' ? undefined : deferredSearch.trim().slice(0, 200) || undefined,
    senderId: selectedSenderId === 'ALL' ? undefined : selectedSenderId,
    ...mediaHubDateBounds(dateFrom, dateTo),
    fileType: activeTab === 'files' && selectedFileType !== 'ALL' ? selectedFileType : undefined,
  }, !hubAccessBlocked);
  const hubAccessDenied = hubAccessBlocked || isMediaHubAccessError(hubError);
  const hubPages = hubAccessDenied ? undefined : cachedHubPages;
  useEffect(() => {
    if (hubAccessBlocked || !isMediaHubAccessError(hubError)) return;
    setDeniedHubScope(hubAccessScope);
    setPreviewHubId(null);
    setOpenPreviewMenuId(null);
    setSelectedAlbumId(null);
    setOpenMenuId(null);
    setSelectedMediaIds(new Set());
    setPendingDeleteForMeItem(null);
    setPendingRecallItem(null);
    evictMediaHubAfterAccessError(hubCache, TOOLS_KEYS.mediaHub(circleId), hubError);
  }, [circleId, hubAccessBlocked, hubAccessScope, hubCache, hubError]);

  const retryMediaHub = () => {
    if (hubAccessBlocked) setDeniedHubScope(null);
    else void refetchMediaHub();
  };
  const { data: circleMembers } = useCircleMembersQuery(circleId);
  const mediaItems = useMemo(() => hubPages?.pages.flatMap((page) => page.media) ?? [], [hubPages]);
  const linkItems = useMemo(() => hubPages?.pages.flatMap((page) => page.links) ?? [], [hubPages]);
  const fileItems = useMemo(() => hubPages?.pages.flatMap((page) => page.files) ?? [], [hubPages]);
  const hasUnfilteredHubItems = hubPages?.pages[0]?.hasAny ?? false;
  const hubUnavailable = hubAccessDenied || (isMediaHubError && !hubPages);

  const accountId = user?.id;
  const albumHiddenKey = accountId ? `circle_mediahub_hidden_${accountId}_${circleId}` : null;
  const sourceChannels = new Set(
    [...mediaItems, ...linkItems, ...fileItems].map((item) => item.channelId).filter((id): id is string => Boolean(id)),
  );
  const { ids: hiddenIds, hide: hideLocally } = useLocallyHiddenItems(accountId && albumHiddenKey ? [
    albumHiddenKey,
    `circle_mediahub_hidden_${circleId}`,
    ...Array.from(sourceChannels, (id) => [hiddenMessagesStorageKey(id), hiddenMessagesStorageKey(id, accountId)]).flat(),
  ] : []);
  const hiddenItemIds = useMemo(() => new Set(hiddenIds), [hiddenIds]);

  const formatDisplayDate = (d: string) => {
    if (!d) return '';
    const parts = d.split('-');
    if (parts.length !== 3) return d;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  // Compute unique senders / uploaders across all resources for the filter dropdown
  const uniqueSenders = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; avatarUrl?: string | null }
    >();
    circleMembers?.forEach((member) => {
      const user = member.user;
      if (user?.id) map.set(user.id, {
        id: user.id,
        name: user.profile?.displayName || member.nickname || t.collab.memberDefault,
        avatarUrl: user.profile?.avatarUrl,
      });
    });
    albums.forEach((alb) => {
      const u = alb.creator?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || alb.creator?.nickname || t.collab.memberDefault,
          avatarUrl: u.profile?.avatarUrl,
        });
      }
    });
    mediaItems.forEach((m) => {
      const u = m.uploader?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || m.uploader?.nickname || t.collab.memberDefault,
          avatarUrl: u.profile?.avatarUrl,
        });
      }
    });
    linkItems.forEach((l) => {
      const u = l.sender?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || l.sender?.nickname || t.collab.memberDefault,
          avatarUrl: u.profile?.avatarUrl,
        });
      }
    });
    fileItems.forEach((f) => {
      const u = f.sender?.user;
      if (u?.id) {
        map.set(u.id, {
          id: u.id,
          name: u.profile?.displayName || f.sender?.nickname || t.collab.memberDefault,
          avatarUrl: u.profile?.avatarUrl,
        });
      }
    });
    return Array.from(map.values());
  }, [circleMembers, albums, mediaItems, linkItems, fileItems, t]);

  // Unique senders for photos inside current Album
  const albumSenders = useMemo(() => {
    if (!albumDetail?.photos) return [];
    const map = new Map<string, { id: string; name: string; avatarUrl?: string | null }>();
    albumDetail.photos.forEach((photo) => {
      const u = photo.uploader?.user;
      const name =
        u?.profile?.displayName ||
        photo.uploader?.nickname ||
        t.collab.memberDefault;
      const id = photo.uploaderId || photo.uploader?.id;
      if (id && !map.has(id)) {
        map.set(id, { id, name, avatarUrl: u?.profile?.avatarUrl });
      }
    });
    return Array.from(map.values());
  }, [albumDetail?.photos, t.collab.memberDefault]);

  // Filtered photos inside current Album
  const filteredAlbumPhotos = useMemo(() => {
    if (!albumDetail?.photos) return [];
    return albumDetail.photos.filter((photo) => {
      if (hiddenItemIds.has(photo.id)) return false;
      if (
        selectedAlbumSenderId !== 'ALL' &&
        photo.uploaderId !== selectedAlbumSenderId
      ) {
        return false;
      }
      const photoDate = photo.createdAt ? photo.createdAt.slice(0, 10) : '';
      if (albumDateFrom && photoDate < albumDateFrom) {
        return false;
      }
      if (albumDateTo && photoDate > albumDateTo) {
        return false;
      }
      return true;
    });
  }, [albumDetail?.photos, selectedAlbumSenderId, albumDateFrom, albumDateTo, hiddenItemIds]);

  const selectedAlbumPhotos = filteredAlbumPhotos.filter((photo) => selectedAlbumPhotoIds.has(photo.id));
  const areAllAlbumPhotosSelected = filteredAlbumPhotos.length > 0
    && selectedAlbumPhotos.length === filteredAlbumPhotos.length;
  const canDeleteAlbumSelection = Boolean(user?.id && selectedAlbumPhotos.length > 0
    && selectedAlbumPhotos.every((photo) => (photo.uploader?.userId || photo.uploader?.user?.id) === user.id));

  useEffect(() => {
    setSelectedAlbumPhotoIds((previous) => {
      const visible = new Set(filteredAlbumPhotos.map((photo) => photo.id));
      const next = new Set([...previous].filter((id) => visible.has(id)));
      return next.size === previous.size ? previous : next;
    });
  }, [filteredAlbumPhotos]);

  // Filtered collections (newest first by default)
  // Media tab has NO search input per user requirement, but respects sender and date filters
  const filteredAlbums = useMemo(() => {
    const result = albums.filter((alb) => {
      if (selectedSenderId !== 'ALL' && alb.creator?.user?.id !== selectedSenderId) {
        return false;
      }
      if (!isMediaHubDateWithinRange(alb.createdAt || alb.updatedAt, dateFrom, dateTo)) {
        return false;
      }
      return true;
    });
    return result.sort((a, b) => {
      const timeA = new Date(a.updatedAt).getTime();
      const timeB = new Date(b.updatedAt).getTime();
      return timeB - timeA;
    });
  }, [albums, selectedSenderId, dateFrom, dateTo]);

  const filteredMediaItems = useMemo(() =>
    mediaItems.filter((item) => !hiddenItemIds.has(item.id) && !(item.messageId && hiddenItemIds.has(item.messageId))),
  [mediaItems, hiddenItemIds]);
  const filteredLinkItems = useMemo(() =>
    linkItems.filter((item) => !hiddenItemIds.has(item.id) && !(item.messageId && hiddenItemIds.has(item.messageId))),
  [linkItems, hiddenItemIds]);
  const filteredFileItems = useMemo(() =>
    fileItems.filter((item) => !hiddenItemIds.has(item.id) && !(item.messageId && hiddenItemIds.has(item.messageId))),
  [fileItems, hiddenItemIds]);

  useEffect(() => {
    const visible = new Set(filteredMediaItems.map((item) => item.id));
    setSelectedMediaIds((current) => {
      if (!current?.size) return current;
      const next = new Set([...current].filter((id) => visible.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [filteredMediaItems]);
  const isPreviewOpen = previewHubId !== null;
  const previewItems = useMemo<HubPreviewItem[]>(() => {
    if (!isPreviewOpen || hubAccessDenied) return [];

    if (selectedAlbumId) {
      if (isAlbumDetailError) return [];
      return filteredAlbumPhotos.map((photo) => ({
        id: photo.id,
        url: photo.fileUrl,
        mediaKind: 'image',
        sentAt: photo.createdAt,
        senderId: photo.uploader?.userId || photo.uploader?.user?.id,
        fileName: photo.fileUrl.split(/[?#]/)[0].split('/').pop(),
        senderName: photo.uploader?.user?.profile?.displayName || photo.uploader?.nickname || t.collab.memberDefault,
        senderAvatar: photo.uploader?.user?.profile?.avatarUrl,
      }));
    }

    if (hubUnavailable) return [];
    if (activeTab === 'media') {
      return filteredMediaItems.map((item) => ({
        id: item.id,
        messageId: item.messageId,
        channelId: item.channelId,
        url: item.fileUrl,
        fileName: item.fileName,
        sentAt: item.createdAt,
        mediaKind: item.mediaKind,
        senderId: item.uploader?.userId || item.uploader?.user?.id,
        senderName: item.uploader?.user?.profile?.displayName || item.uploader?.nickname || t.collab.memberDefault,
        senderAvatar: item.uploader?.user?.profile?.avatarUrl,
      }));
    }

    return filteredFileItems.map((item) => ({
      id: item.id,
      messageId: item.messageId,
      channelId: item.channelId,
      url: item.fileUrl,
      fileName: item.fileName,
      fileSize: item.fileSize,
      sentAt: item.sentAt,
      senderId: item.sender?.userId || item.sender?.user?.id,
      senderName: item.sender?.user?.profile?.displayName || item.sender?.nickname || t.collab.memberDefault,
      senderAvatar: item.sender?.user?.profile?.avatarUrl,
    }));
  }, [
    activeTab, filteredAlbumPhotos, filteredFileItems, filteredMediaItems,
    hubAccessDenied, hubUnavailable, isAlbumDetailError, isPreviewOpen, selectedAlbumId, t.collab.memberDefault,
  ]);
  const previewIndex = previewItems.findIndex((item) => item.id === previewHubId);
  const previewHubFile = findMediaHubPreview(previewItems, previewHubId);
  const handlePreviewStep = (delta: -1 | 1) => {
    setOpenPreviewMenuId(null);
    setPreviewHubId(previewItems[previewIndex + delta]?.id ?? null);
  };

  useEffect(() => {
    if (previewHubId && !previewHubFile) {
      setPreviewHubId(null);
      setOpenPreviewMenuId(null);
    }
  }, [previewHubId, previewHubFile]);




  const createAlbumMutation = useCreateAlbumMutation(circleId);
  const updateAlbumMutation = useUpdateAlbumMutation(circleId);
  const deleteAlbumMutation = useDeleteAlbumMutation(circleId);
  const addPhotosMutation = useAddPhotosMutation(circleId, selectedAlbumId || '');
  const deletePhotoMutation = useDeletePhotoMutation(circleId, selectedAlbumId || undefined);

  const { uploadMedia, isUploading } = useUploadMedia();

  useEffect(() => {
    if (
      !isCreateModalOpen &&
      !isConfirmDeleteAlbumOpen &&
      !isEditingAlbumTitle &&
      !isMediaSelectMode &&
      !isAlbumSelectMode &&
      !openMenuId
    )
      return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openMenuId) {
          setOpenMenuId(null);

        } else if (isConfirmDeleteAlbumOpen) {
          setIsConfirmDeleteAlbumOpen(false);
        } else if (isEditingAlbumTitle) {
          setIsEditingAlbumTitle(false);
        } else if (isCreateModalOpen) {
          setIsCreateModalOpen(false);
          setCreateError(null);
        } else if (isMediaSelectMode) {
          setIsMediaSelectMode(false);
          setSelectedMediaIds(new Set());
        } else if (isAlbumSelectMode) {
          setIsAlbumSelectMode(false);
          setSelectedAlbumPhotoIds(new Set());
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isCreateModalOpen,
    isConfirmDeleteAlbumOpen,
    isEditingAlbumTitle,
    isMediaSelectMode,
    isAlbumSelectMode,
    openMenuId,
  ]);

  // Horizontal Scroll for Albums Carousel (Hỗ trợ người dùng chuột máy tính)
  const albumScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkAlbumScroll = () => {
    const el = albumScrollRef.current;
    if (!el) return;
    const hasScrollableOverflow = el.scrollWidth > el.clientWidth + 4;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(
      hasScrollableOverflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    );
  };

  const handleScrollAlbums = (direction: 'left' | 'right') => {
    const el = albumScrollRef.current;
    if (!el) return;
    const scrollAmount = Math.max(el.clientWidth * 0.75, 260);
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
    setTimeout(checkAlbumScroll, 350);
  };

  useEffect(() => {
    checkAlbumScroll();
    const handleResize = () => checkAlbumScroll();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [filteredAlbums]);

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setCreateError(t.collab.enterAlbumNameError);
      return;
    }

    setCreateError(null);
    try {
      await createAlbumMutation.mutateAsync({
        albumTitle: newTitle.trim(),
      });

      setNewTitle('');
      setIsCreateModalOpen(false);
    } catch (err: any) {
      setCreateError(err?.message || t.collab.createAlbumError);
    }
  };

  const handleUploadFiles = async (filesToUpload: File[]) => {
    if (!filesToUpload || filesToUpload.length === 0 || !selectedAlbumId) return;

    setAlbumError(null);
    setIsUploadingBatch(true);
    setUploadProgress({ completed: 0, total: filesToUpload.length });

    const failed: File[] = [];
    let completedCount = 0;
    const poolLimit = 3;
    let cursor = 0;

    const runWorker = async () => {
      while (cursor < filesToUpload.length) {
        const index = cursor++;
        const file = filesToUpload[index];
        if (!file) continue;

        try {
          const res = await uploadMedia({
            folder: 'albums',
            circleId,
            file,
          });
          if (res?.publicUrl) {
            // Progressive commit: lưu ngay vào album để người dùng thấy ảnh xuất hiện tức thì
            await addPhotosMutation.mutateAsync({
              photos: [
                {
                  fileUrl: res.publicUrl,
                  caption: file.name.replace(/\.[^/.]+$/, ''),
                },
              ],
            });
          } else {
            failed.push(file);
          }
        } catch (err) {
          console.error('Error uploading photo:', file.name, err);
          failed.push(file);
        } finally {
          completedCount++;
          setUploadProgress({ completed: completedCount, total: filesToUpload.length });
        }
      }
    };

    const workers = Array.from(
      { length: Math.min(poolLimit, filesToUpload.length) },
      () => runWorker(),
    );

    await Promise.allSettled(workers);

    setFailedUploadFiles(failed);
    setIsUploadingBatch(false);
    setUploadProgress(null);

    if (failed.length > 0) {
      setAlbumError(
        locale === 'vi'
          ? `Đã hoàn tất tải lên một phần. Có ${failed.length} ảnh gặp lỗi mạng.`
          : `Partially uploaded. ${failed.length} photos encountered network issues.`,
      );
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !selectedAlbumId) return;
    const filesArray = Array.from(files);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    await handleUploadFiles(filesArray);
  };

  const handleDeleteAlbum = async (albumId: string) => {
    setAlbumError(null);
    try {
      await deleteAlbumMutation.mutateAsync(albumId);
      setConfirmDeleteAlbumId(null);
      if (selectedAlbumId === albumId) {
        setSelectedAlbumId(null);
      }
    } catch (err: any) {
      setAlbumError(err?.message || t.collab.deleteAlbumError);
      setConfirmDeleteAlbumId(null);
    }
  };

  const handleRecallAlbumPhoto = async () => {
    const photo = albumDetail?.photos?.find((item) => item.id === pendingAlbumRecallId);
    if (!photo || !accountId || (photo.uploader?.userId || photo.uploader?.user?.id) !== accountId) return;
    setAlbumError(null);
    try {
      await deletePhotoMutation.mutateAsync(photo.id);
    } catch (error) {
      setAlbumError(error instanceof Error ? error.message : t.collab.deletePhotoError);
    } finally {
      setPendingAlbumRecallId(null);
    }
  };

  // Multi-download photos helper
  const handleDownloadPhotos = async (
    photos: { fileUrl: string; fileName?: string | null }[],
  ) => {
    if (photos.length === 0) return;
    setIsDownloading(true);
    try {
      for (let i = 0; i < photos.length; i++) {
        const p = photos[i];
        try {
          const res = await fetch(p.fileUrl);
          const blob = await res.blob();
          const blobUrl = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = p.fileName || `photo-${Date.now()}-${i + 1}.jpg`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(blobUrl);
        } catch {
          window.open(p.fileUrl, '_blank');
        }
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadSelectedMedia = () => {
    const selected = filteredMediaItems.filter((m) => selectedMediaIds.has(m.id));
    handleDownloadPhotos(selected);
  };

  const handleExitMediaSelect = () => {
    setIsMediaSelectMode(false);
    setSelectedMediaIds(new Set());
  };

  const toggleMediaSelect = (id: string) => {
    setSelectedMediaIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDownloadSelectedAlbumPhotos = () => {
    void handleDownloadPhotos(selectedAlbumPhotos);
  };

  const handleSelectAllAlbumPhotos = () => {
    setSelectedAlbumPhotoIds(new Set(areAllAlbumPhotosSelected ? [] : filteredAlbumPhotos.map((photo) => photo.id)));
  };

  const toggleAlbumPhotoSelect = (id: string) => {
    setSelectedAlbumPhotoIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchDeleteAlbumPhotos = () => {
    if (!canDeleteAlbumSelection || isDeletingPhotos) return;
    setIsConfirmBatchDeletePhotosOpen(true);
  };

  const handleExecuteBatchDeleteAlbumPhotos = async () => {
    if (!canDeleteAlbumSelection || isDeletingPhotos) return;
    setIsDeletingPhotos(true);
    const results = await Promise.allSettled(
      selectedAlbumPhotos.map((photo) => deletePhotoMutation.mutateAsync(photo.id)),
    );
    const deleted = new Set(selectedAlbumPhotos.filter((_, index) => results[index]?.status === 'fulfilled').map((photo) => photo.id));
    setSelectedAlbumPhotoIds((current) => new Set([...current].filter((id) => !deleted.has(id))));
    setIsConfirmBatchDeletePhotosOpen(false);
    setIsDeletingPhotos(false);
    if (deleted.size === selectedAlbumPhotos.length) {
      setIsAlbumSelectMode(false);
    } else {
      setAlbumError(t.collab.deletePhotoError);
    }
  };

  const handleStartEditAlbumTitle = () => {
    if (!albumDetail) return;
    setEditingAlbumTitleValue(albumDetail.albumTitle);
    setIsEditingAlbumTitle(true);
    setTimeout(() => {
      albumTitleInputRef.current?.focus();
      albumTitleInputRef.current?.select();
    }, 50);
  };

  const handleSaveInlineAlbumTitle = async () => {
    if (!albumDetail || !selectedAlbumId) {
      setIsEditingAlbumTitle(false);
      return;
    }
    const trimmed = editingAlbumTitleValue.trim();
    if (!trimmed || trimmed === albumDetail.albumTitle) {
      setIsEditingAlbumTitle(false);
      return;
    }
    try {
      await updateAlbumMutation.mutateAsync({
        albumId: selectedAlbumId,
        input: {
          albumTitle: trimmed,
          description: albumDetail.description || undefined,
        },
      });
    } catch (err: any) {
      setAlbumError(
        err?.message ||
          (locale === 'vi' ? 'Không thể đổi tên album' : 'Failed to rename album'),
      );
    } finally {
      setIsEditingAlbumTitle(false);
    }
  };

  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';

  const handleCopyLink = async (id: string, url: string) => {
    try {
      const cleanUrl = url.trim().replace(/[.,;:)\]}"']+$/, '');
      await navigator.clipboard.writeText(cleanUrl);
      setCopiedLinkId(id);
      setImageSearchNotice(t.collab.copyLinkSuccess || 'Đã sao chép liên kết!');
      setTimeout(() => {
        setCopiedLinkId(null);
        setImageSearchNotice(null);
      }, 2000);
    } catch (err) {
      console.error('Failed to copy link:', err);
      setImageSearchNotice(t.common.error);
      setTimeout(() => setImageSearchNotice(null), 3000);
    }
  };

  const handleCopyMedia = async (url: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      let pngBlob = blob;
      if (blob.type !== 'image/png') {
        pngBlob = await new Promise<Blob>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          const objectUrl = URL.createObjectURL(blob);
          img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(blob);
              return;
            }
            ctx.drawImage(img, 0, 0);
            canvas.toBlob((b) => resolve(b || blob), 'image/png');
          };
          img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(blob);
          };
          img.src = objectUrl;
        });
      }

      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'image/png': pngBlob,
          }),
        ]);
        setImageSearchNotice(t.collab.copyImageSuccess || 'Đã sao chép ảnh vào clipboard!');
        setTimeout(() => setImageSearchNotice(null), 2500);
        return;
      }

      await navigator.clipboard.writeText(url);
      setImageSearchNotice(t.collab.copyLinkSuccess || 'Đã sao chép liên kết!');
      setTimeout(() => setImageSearchNotice(null), 2500);
    } catch (err) {
      console.warn('Failed to copy image blob, fallback to text:', err);
      try {
        await navigator.clipboard.writeText(url);
        setImageSearchNotice(t.collab.copyLinkSuccess || 'Đã sao chép liên kết!');
        setTimeout(() => setImageSearchNotice(null), 2500);
      } catch (e) {
        console.error('Failed to copy:', e);
      }
    }
  };

  const handleViewOriginalMessage = (
    channelId?: string | null,
    messageId?: string | null,
  ) => {
    if (!messageId) return;
    closeHubPreview();
    setOpenMenuId(null);
    const store = useCircleStore.getState();
    store.setActiveCircleId(circleId);
    store.setActiveCircleView('chat');
    if (channelId) store.setActiveChannelId(channelId);
    const params = new URLSearchParams();
    if (channelId) params.set('channelId', channelId);
    params.set('messageId', messageId);
    router.push(`/chat?${params.toString()}`);
  };

  const handleDownloadFile = (url: string, fileName?: string | null) =>
    downloadFileToDevice(url, fileName || url.split('/').pop() || 'download');

  const handleExecuteDeleteForMe = () => {
    if (!pendingDeleteForMeItem || !albumHiddenKey || !accountId) return;
    const { id, messageId, channelId } = pendingDeleteForMeItem;
    try {
      const key = messageId && channelId ? hiddenMessagesStorageKey(channelId, accountId) : albumHiddenKey;
      hideLocally(key, messageId || id);
      setPendingDeleteForMeItem(null);
      setImageSearchNotice(t.collab.deleteForMeNotice);
      setTimeout(() => setImageSearchNotice(null), 3000);
    } catch {
      setPendingDeleteForMeItem(null);
      setAlbumError(t.common.error);
    }
  };

  const handleExecuteRecall = async () => {
    if (!pendingRecallItem?.messageId || isRecalling) return;
    try {
      await recallMessage.mutateAsync(pendingRecallItem.messageId);
      setImageSearchNotice(t.collab.recallSuccessNotice);
      setTimeout(() => setImageSearchNotice(null), 3000);
    } catch (err: any) {
      setAlbumError(err?.message || t.chat.recallError);
      setTimeout(() => setAlbumError(null), 4000);
    } finally {
      setPendingRecallItem(null);
    }
  };

  const formatFileSize = (bytes?: number | null) => {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const getFileExtColor = (ext?: string, fileName?: string) => {
    const upper = (ext || '').toUpperCase();
    const fnUpper = (fileName || '').toUpperCase();
    if (['PDF'].includes(upper))
      return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
    if (['DOC', 'DOCX', 'TXT', 'MD'].includes(upper))
      return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
    if (['XLS', 'XLSX', 'CSV'].includes(upper))
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
    if (['PPT', 'PPTX'].includes(upper))
      return 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20';
    if (upper === 'CANVA' || fnUpper.includes('CANVA'))
      return 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20';
    if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(upper))
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
    return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20';
  };

  const hubConfirmations = (
    <>
      <ConfirmModal
        isOpen={isConfirmBatchDeletePhotosOpen}
        onClose={() => setIsConfirmBatchDeletePhotosOpen(false)}
        onConfirm={handleExecuteBatchDeleteAlbumPhotos}
        title={t.common.delete}
        description={t.collab.batchDeletePhotosConfirm.replace('{count}', String(selectedAlbumPhotos.length))}
        confirmLabel={t.common.delete}
        variant="danger"
        isLoading={isDeletingPhotos}
      />

      {/* Confirm Modal for Delete For Me (Xoá ở phía tôi) */}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteForMeItem)}
        onClose={() => setPendingDeleteForMeItem(null)}
        onConfirm={handleExecuteDeleteForMe}
        title={t.collab.deleteForMeConfirmTitle}
        description={t.collab.deleteForMeConfirmDesc}
        confirmLabel={t.collab.actionDeleteForMe}
        variant="warning"
      />

      <ConfirmModal
        isOpen={Boolean(pendingAlbumRecallId)}
        onClose={() => setPendingAlbumRecallId(null)}
        onConfirm={handleRecallAlbumPhoto}
        title={t.collab.recallAlbumPhotoTitle}
        description={t.collab.recallAlbumPhotoDesc}
        confirmLabel={t.collab.actionRecall}
        variant="danger"
        isLoading={deletePhotoMutation.isPending}
      />

      {/* Confirm Modal for Recall (Thu hồi) */}
      <ConfirmModal
        isOpen={Boolean(pendingRecallItem)}
        onClose={() => setPendingRecallItem(null)}
        onConfirm={handleExecuteRecall}
        title={t.collab.recallConfirmTitle}
        description={t.collab.recallConfirmDesc}
        confirmLabel={t.collab.actionRecall}
        variant="danger"
        isLoading={isRecalling}
      />
    </>
  );

  const loadMoreHub = !hubUnavailable && (hasNextPage || isFetchNextPageError) ? (
    <button type="button" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}
      className="mx-auto my-4 block rounded-full px-4 py-2 text-sm font-semibold text-circle-primary disabled:opacity-50">
      {isFetchingNextPage ? t.common.loading : isFetchNextPageError ? t.common.retry : t.collab.mediaHubLoadMore}
    </button>
  ) : null;
  const hubLoadError = (
    <div role="alert" className="flex flex-col items-center gap-2 py-8 text-sm">
      <span>{t.collab.mediaHubLoadError}</span>
      <button type="button" onClick={retryMediaHub} className="rounded-full px-4 py-2 font-semibold text-circle-primary">
        {t.common.retry}
      </button>
    </div>
  );

  const hubPreview = (
    <MediaPreviewModal
      isOpen={Boolean(previewHubFile)}
      onClose={closeHubPreview}
      url={previewHubFile?.url ?? null}
      fileName={previewHubFile?.fileName}
      mediaKind={previewHubFile?.mediaKind}
      fileSize={previewHubFile?.fileSize}
      senderName={previewHubFile?.senderName}
      senderAvatar={previewHubFile?.senderAvatar}
      sentAt={previewHubFile?.sentAt}
      afterDownloadActions={previewHubFile && (
        <div className="relative">
          <button
            type="button"
            aria-label={t.collab.moreOptions}
            aria-expanded={openPreviewMenuId === previewHubFile.id}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={() => setOpenPreviewMenuId(openPreviewMenuId === previewHubFile.id ? null : previewHubFile.id)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <MoreVertical className="h-5 w-5" />
          </button>
          {openPreviewMenuId === previewHubFile.id && (
            <MediaItemActionMenu
              type="media"
              onViewOriginal={previewHubFile.messageId ? () =>
                handleViewOriginalMessage(previewHubFile.channelId, previewHubFile.messageId) : undefined}
              onDeleteForMe={() => {
                setPendingDeleteForMeItem(previewHubFile);
                closeHubPreview();
              }}
              onRecall={accountId && previewHubFile.senderId === accountId && (selectedAlbumId || previewHubFile.messageId)
                ? () => {
                  if (selectedAlbumId) setPendingAlbumRecallId(previewHubFile.id);
                  else setPendingRecallItem(previewHubFile);
                  closeHubPreview();
                }
                : undefined}
              onClose={() => setOpenPreviewMenuId(null)}
              t={t}
            />
          )}
        </div>
      )}
      onPrev={previewIndex > 0 ? () => handlePreviewStep(-1) : undefined}
      onNext={previewIndex >= 0 && previewIndex + 1 < previewItems.length ? () => handlePreviewStep(1) : undefined}
      onDownload={async () => {
        if (previewHubFile?.url) {
          await downloadFileToDevice(previewHubFile.url, previewHubFile.fileName);
        }
      }}
    />
  );

  // =========================================================================
  // VIEW: ALBUM DETAIL
  // =========================================================================
  if (selectedAlbumId) {
    return (
      <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
        {/* Floating Pill Controls */}
        <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-30 flex flex-col items-center gap-2 px-4 md:px-6">
          <div className="w-full flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedAlbumId(null);
                setConfirmDeleteAlbumId(null);
                setAlbumError(null);
                setIsAlbumSelectMode(false);
                setSelectedAlbumPhotoIds(new Set());
              }}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text font-bold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <ChevronLeft className="h-4 w-4 shrink-0 text-circle-primary" />
              <span>{locale === 'vi' ? 'Album' : 'Albums'}</span>
            </button>

            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                multiple
                accept="image/*"
                className="hidden"
              />

              {/* 1. Nút Tìm kiếm theo ảnh trong album */}
              <button
                type="button"
                onClick={() => {
                  setImageSearchNotice(t.collab.imageSearchComingSoon);
                  setTimeout(() => setImageSearchNotice(null), 3000);
                }}
                className="h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary dark:hover:text-circle-primary transition-all active:scale-95 cursor-pointer"
                title={t.collab.imageSearchBtn}
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.collab.imageSearchBtn}</span>
              </button>

              {/* 2. Bộ lọc Người gửi trong album (luôn hiển thị) */}
              <SenderFilterPopover
                senders={albumSenders}
                selectedSenderId={selectedAlbumSenderId}
                onSelectSenderId={setSelectedAlbumSenderId}
                label={t.collab.filterBySender}
                searchPlaceholder={t.collab.searchSendersPlaceholder}
                noMemberText={t.circle.noMemberFound}
                clearTitle={t.collab.clearFilter}
              />

              {/* 3. Bộ lọc Ngày gửi trong album (luôn hiển thị) */}
              <DateRangePickerPopover
                dateFrom={albumDateFrom}
                dateTo={albumDateTo}
                onDateFromChange={setAlbumDateFrom}
                onDateToChange={setAlbumDateTo}
                label={t.collab.filterDateBtn}
                fromPlaceholder={t.collab.filterDateFrom || 'Từ ngày'}
                toPlaceholder={t.collab.filterDateTo || 'Đến ngày'}
                locale={locale}
                clearTitle={t.collab.clearFilter}
              />

              {/* 4. Nút Chọn ảnh trong Album (luôn hiển thị ngay từ đầu, giữ nguyên text để tránh co dãn) */}
              <button
                type="button"
                onClick={() => {
                  setIsAlbumSelectMode((prev) => !prev);
                  setSelectedAlbumPhotoIds(new Set());
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full backdrop-blur-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer shrink-0 ${
                  isAlbumSelectMode
                    ? 'bg-circle-primary text-white border-circle-primary shadow-xs'
                    : 'bg-white/92 dark:bg-circle-dark-surface/90 border-circle-hairline/80 dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>{t.collab.selectAction}</span>
              </button>

              {/* 5. Nút Tải ảnh lên */}
              <button
                type="button"
                disabled={isUploadingBatch || isUploading || addPhotosMutation.isPending}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full backdrop-blur-xl bg-circle-primary hover:bg-circle-sage text-white font-bold text-xs sm:text-sm shadow-sm border border-white/20 transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
              >
                {isUploadingBatch || isUploading || addPhotosMutation.isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>
                      {uploadProgress
                        ? `${t.common.uploading} (${uploadProgress.completed}/${uploadProgress.total})`
                        : t.common.uploading}
                    </span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{t.collab.uploadPhotos}</span>
                  </>
                )}
              </button>

              {/* 6. Nút Xoá album (Trash2 - luôn hiển thị) */}
              <button
                type="button"
                onClick={() => setIsConfirmDeleteAlbumOpen(true)}
                className="flex items-center justify-center h-9 w-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500 hover:text-rose-600 transition-all active:scale-95 cursor-pointer"
                title={t.collab.deleteThisAlbum}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Upload Progress Bar */}
          {uploadProgress && (
            <div className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-circle-primary/10 border border-circle-primary/20 text-xs font-semibold text-circle-primary max-w-4xl w-full backdrop-blur-md">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span>
                  {locale === 'vi'
                    ? `Đang xử lý tải lên (${uploadProgress.completed}/${uploadProgress.total} ảnh)...`
                    : `Uploading photos (${uploadProgress.completed}/${uploadProgress.total})...`}
                </span>
              </div>
            </div>
          )}

          {/* Failed Uploads Retry Banner */}
          {failedUploadFiles.length > 0 && !uploadProgress && (
            <div className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-xs font-medium text-amber-800 dark:text-amber-300 max-w-4xl w-full backdrop-blur-md">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {locale === 'vi'
                    ? `Có ${failedUploadFiles.length} ảnh tải lên thất bại do mạng gián đoạn.`
                    : `${failedUploadFiles.length} photos failed to upload due to network disruption.`}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleUploadFiles(failedUploadFiles)}
                  className="px-3 py-1 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shadow-sm transition-all active:scale-95 cursor-pointer"
                >
                  {locale === 'vi'
                    ? `Thử lại (${failedUploadFiles.length} ảnh)`
                    : `Retry (${failedUploadFiles.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setFailedUploadFiles([])}
                  className="p-1 rounded-full hover:bg-amber-500/20 text-amber-700 dark:text-amber-400"
                  title={t.common.dismiss}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {imageSearchNotice && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-circle-primary/10 border border-circle-primary/20 text-xs font-medium text-circle-primary max-w-4xl w-full backdrop-blur-md">
              <div className="flex items-center gap-2">
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>{imageSearchNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setImageSearchNotice(null)}
                className="p-0.5 rounded-full hover:bg-circle-primary/20"
                title={t.common.close}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {albumError && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-400 max-w-4xl w-full backdrop-blur-md">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{albumError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAlbumError(null)}
                className="p-0.5 rounded-full hover:bg-rose-500/20"
                title={t.common.dismiss}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Scroll-under Content Layer */}
        <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-28 lg:pt-20 pb-16">
          {isLoadingDetail ? (
            <div className="flex-1 flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-circle-slate dark:text-circle-dark-muted" />
            </div>
          ) : albumDetail ? (
            <div className="space-y-6 w-full">
              <div>
                <div className="flex items-center gap-2">
                  {isEditingAlbumTitle ? (
                    <input
                      ref={albumTitleInputRef}
                      type="text"
                      value={editingAlbumTitleValue}
                      onChange={(e) => setEditingAlbumTitleValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveInlineAlbumTitle();
                        } else if (e.key === 'Escape') {
                          setIsEditingAlbumTitle(false);
                        }
                      }}
                      onBlur={handleSaveInlineAlbumTitle}
                      className="text-xl font-bold bg-white dark:bg-circle-dark-surface border-2 border-circle-primary rounded-xl px-2.5 py-0.5 text-circle-charcoal dark:text-circle-dark-text focus:outline-none shadow-sm max-w-md w-full"
                    />
                  ) : (
                    <>
                      <h2
                        onClick={handleStartEditAlbumTitle}
                        className="text-xl font-bold text-circle-charcoal dark:text-circle-dark-text cursor-pointer hover:text-circle-primary transition-colors"
                        title={t.collab.editAlbumTitle}
                      >
                        {albumDetail.albumTitle}
                      </h2>
                      <button
                        type="button"
                        onClick={handleStartEditAlbumTitle}
                        className="p-1.5 rounded-full text-circle-slate hover:text-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
                        title={t.collab.editAlbumTitle}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
                {albumDetail.description && (
                  <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1">
                    {albumDetail.description}
                  </p>
                )}
                <div className="flex items-center gap-3 text-[11px] text-circle-slate dark:text-circle-dark-muted mt-2">
                  <span>
                    {t.collab.albumPhotoUnit.replace(
                      '{count}',
                      String(filteredAlbumPhotos?.length || 0),
                    )}
                  </span>
                  <span>•</span>
                  <span>
                    {t.collab.pollCreatedBy.replace(
                      '{name}',
                      albumDetail.creator?.user?.profile?.displayName || t.collab.memberDefault,
                    )}
                  </span>
                </div>
              </div>

              {/* Photos Grid */}
              {filteredAlbumPhotos && filteredAlbumPhotos.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 w-full">
                  {filteredAlbumPhotos.map((photo) => {
                    const senderUser = photo.uploader?.user;
                    const senderName =
                      senderUser?.profile?.displayName ||
                      photo.uploader?.nickname ||
                      t.collab.memberDefault;
                    const senderAvatar = senderUser?.profile?.avatarUrl;

                    return (
                      <div
                        key={photo.id}
                        onClick={() => {
                          if (isAlbumSelectMode) {
                            toggleAlbumPhotoSelect(photo.id);
                          } else {
                            setPreviewHubId(photo.id);
                          }
                        }}
                        className="group relative aspect-square rounded-2xl overflow-hidden bg-circle-wash dark:bg-circle-dark-wash cursor-pointer border border-circle-hairline/80 dark:border-circle-dark-hairline/80 shadow-2xs hover:shadow-md transition-all hover:border-circle-primary/50"
                      >
                        <img
                          src={photo.fileUrl}
                          alt={photo.caption || t.collab.albumPhotoFallback}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        {/* Top-left: Sender avatar */}
                        <div className="absolute top-1.5 left-1.5 z-10 flex items-center pointer-events-none">
                          {senderAvatar ? (
                            <img
                              src={senderAvatar}
                              alt=""
                              className="h-[18px] w-[18px] rounded-full object-cover border border-white/90 dark:border-circle-dark-surface/90 shadow-xs"
                            />
                          ) : (
                            <div className="h-[18px] w-[18px] rounded-full bg-circle-primary text-white flex items-center justify-center text-[9px] font-bold border border-white/90 dark:border-circle-dark-surface/90 shadow-xs">
                              {senderName.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>

                        {/* Top-right: Selection indicator when in select mode */}
                        {isAlbumSelectMode && (
                          <div className="absolute top-2 right-2 z-20 pointer-events-none">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                                selectedAlbumPhotoIds.has(photo.id)
                                  ? 'bg-circle-primary text-white shadow-md'
                                  : 'bg-black/40 backdrop-blur-sm border-2 border-white/80'
                              }`}
                            >
                              {selectedAlbumPhotoIds.has(photo.id) && (
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              )}
                            </div>
                          </div>
                        )}

                        {/* Bottom: Hover/Hold strip */}
                        <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-200 pointer-events-none flex items-center justify-between text-[10px] text-white/90">
                          <span className="truncate max-w-[62%] font-medium drop-shadow-xs">
                            {t.collab.pollCreatedBy.replace('{name}', senderName)}
                          </span>
                          <span className="shrink-0 text-white/75 drop-shadow-xs">
                            {new Date(photo.createdAt).toLocaleDateString(dateLocale)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-circle-hairline dark:border-circle-dark-hairline bg-white/50 dark:bg-circle-dark-surface/50">
                  <ImageIcon className="h-10 w-10 text-circle-slate dark:text-circle-dark-muted opacity-40 mb-3" />
                  <h4 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
                    {albumDetail.photos && albumDetail.photos.length > 0
                      ? (locale === 'vi' ? 'Không tìm thấy ảnh phù hợp bộ lọc' : 'No photos match the filter')
                      : t.collab.albumEmptyPhotosTitle}
                  </h4>
                  <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1 mb-4">
                    {albumDetail.photos && albumDetail.photos.length > 0
                      ? (locale === 'vi' ? 'Thử chọn người gửi khác hoặc khoảng ngày khác' : 'Try selecting another sender or date range')
                      : t.collab.albumEmptyPhotosDesc}
                  </p>
                  {(!albumDetail.photos || albumDetail.photos.length === 0) && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 rounded-lg bg-circle-charcoal dark:bg-circle-primary px-4 py-2 text-xs font-semibold text-white dark:text-circle-dark-canvas hover:bg-circle-sage hover:text-white dark:hover:text-white transition-all cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t.collab.albumUploadNow}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : null}


        </div>

        {/* Floating Bottom Action Bar cho Album Multi-select */}
        {isAlbumSelectMode && (
          <div className="fixed bottom-6 inset-x-0 z-40 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-full backdrop-blur-2xl bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline/90 dark:border-white/15 shadow-2xl">
              <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.common.selectedCount.replace(
                  '{count}',
                  String(selectedAlbumPhotos.length),
                )}
              </span>
              <div className="h-4 w-px bg-circle-hairline dark:bg-circle-dark-hairline" />
              <button
                type="button"
                onClick={handleSelectAllAlbumPhotos}
                disabled={!filteredAlbumPhotos.length || isDeletingPhotos}
                className="text-xs font-semibold text-circle-slate hover:text-circle-charcoal dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                {areAllAlbumPhotosSelected
                  ? t.common.deselectAll
                  : t.common.selectAll}
              </button>
              <button
                type="button"
                disabled={!selectedAlbumPhotos.length || isDownloading || isDeletingPhotos}
                onClick={handleDownloadSelectedAlbumPhotos}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-circle-primary hover:bg-circle-sage text-white text-xs font-bold shadow-xs transition-all disabled:opacity-40 active:scale-95 cursor-pointer"
              >
                {isDownloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>{t.collab.savePhotosAction}</span>
              </button>
              <button
                type="button"
                disabled={!canDeleteAlbumSelection || isDeletingPhotos || isDownloading}
                onClick={handleBatchDeleteAlbumPhotos}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-40 active:scale-95 cursor-pointer"
              >
                {isDeletingPhotos ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>{t.common.delete}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAlbumSelectMode(false);
                  setSelectedAlbumPhotoIds(new Set());
                }}
                className="p-1 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate"
                title={t.common.cancel}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Modal: Xác nhận Xóa Album */}
        {isConfirmDeleteAlbumOpen && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsConfirmDeleteAlbumOpen(false);
              }
            }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-circle-dark-surface p-5 shadow-2xl border border-circle-hairline dark:border-circle-dark-hairline space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {t.collab.deleteThisAlbum}
                  </h3>
                  <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-0.5 font-medium truncate max-w-[200px]">
                    {albumDetail?.albumTitle}
                  </p>
                </div>
              </div>
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {t.collab.deleteThisAlbumDesc}
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmDeleteAlbumOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  disabled={deleteAlbumMutation.isPending}
                  onClick={async () => {
                    if (selectedAlbumId) {
                      await handleDeleteAlbum(selectedAlbumId);
                      setIsConfirmDeleteAlbumOpen(false);
                    }
                  }}
                  className="px-4 py-2 rounded-full bg-rose-500 hover:bg-rose-600 text-xs font-bold text-white transition-all disabled:opacity-50 active:scale-95 cursor-pointer shadow-sm"
                >
                  {deleteAlbumMutation.isPending ? t.common.loading : t.common.delete}
                </button>
              </div>
            </div>
          </div>
        )}

        {hubConfirmations}
        {hubPreview}
      </div>
    );
  }

  // =========================================================================
  // VIEW: ALBUMS & MEDIA HUB LIST
  // =========================================================================
  return (
    <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
      {/* Floating Pill Controls Bar */}
      <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-30 flex flex-col items-center gap-2 px-4 md:px-6">
        <div className="w-full flex items-center justify-between gap-2">
          {/* Left: 3 Tab Buttons (File phương tiện, File liên kết, File) */}
          <div className="pointer-events-auto inline-flex items-center p-1 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('media');
                setSearchQuery('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'media'
                  ? 'bg-circle-primary text-white shadow-xs'
                  : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{t.collab.tabMedia}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('links');
                setSearchQuery('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'links'
                  ? 'bg-circle-primary text-white shadow-xs'
                  : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{t.collab.tabLinks}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('files');
                setSearchQuery('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'files'
                  ? 'bg-circle-primary text-white shadow-xs'
                  : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{t.collab.tabFiles}</span>
            </button>
          </div>

          {/* Right: Contextual Controls per active tab */}
          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            {/* Search Input (Hidden on media tab per requirement) */}
            {activeTab !== 'media' && (
              <div className="relative flex items-center">
                <Search className="absolute left-2.5 h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeTab === 'links'
                      ? t.collab.searchLinksPlaceholder
                      : t.collab.searchFilesPlaceholder
                  }
                  className="h-9 w-48 sm:w-64 md:w-72 lg:w-80 pl-7 pr-7 rounded-full text-xs backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:outline-none focus:ring-1.5 focus:ring-circle-primary transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 p-0.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate"
                    title={t.common.close}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* TAB MEDIA: Button Tìm kiếm theo ảnh */}
            {activeTab === 'media' && (
              <button
                type="button"
                onClick={() => {
                  setImageSearchNotice(t.collab.imageSearchComingSoon);
                  setTimeout(() => setImageSearchNotice(null), 3000);
                }}
                className="h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary dark:hover:text-circle-primary transition-all active:scale-95 cursor-pointer"
                title={t.collab.imageSearchBtn}
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.collab.imageSearchBtn}</span>
              </button>
            )}

            {/* TAB FILES: Lọc loại file (Custom Popover không có dòng 'Loại file', có nút X trên nút để reset) */}
            {activeTab === 'files' && (
              <FileTypeFilterPopover
                selectedFileType={selectedFileType}
                onSelectFileType={setSelectedFileType}
                label={t.collab.filterFileType}
                labels={{
                  ALL: t.collab.filterFileType,
                  PDF: t.collab.fileTypePdf,
                  WORD: t.collab.fileTypeWord,
                  EXCEL: t.collab.fileTypeExcel,
                  CANVA: t.collab.fileTypeCanva,
                  ARCHIVES: t.collab.fileTypeArchives,
                  OTHER: t.collab.fileTypeOther,
                }}
                clearTitle={t.collab.clearFilter}
              />
            )}

            {/* Bộ lọc theo người gửi (luôn hiển thị) */}
            <SenderFilterPopover
              senders={uniqueSenders}
              selectedSenderId={selectedSenderId}
              onSelectSenderId={setSelectedSenderId}
              label={t.collab.filterBySender}
              searchPlaceholder={t.collab.searchSendersPlaceholder}
              noMemberText={t.circle.noMemberFound}
              clearTitle={t.collab.clearFilter}
            />

            {/* Bộ lọc Ngày gửi: Popover cố định kích thước nút, mở rộng kéo dài xuống là lịch */}
            <DateRangePickerPopover
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateFromChange={setDateFrom}
              onDateToChange={setDateTo}
              label={t.collab.filterDateBtn}
              fromPlaceholder={t.collab.filterDateFrom || 'Từ ngày'}
              toPlaceholder={t.collab.filterDateTo || 'Đến ngày'}
              locale={locale}
              clearTitle={t.collab.clearFilter}
            />
          </div>
        </div>

        {imageSearchNotice && (
          <div className="pointer-events-auto flex items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-circle-primary/10 border border-circle-primary/20 text-xs font-medium text-circle-primary max-w-4xl w-full backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Camera className="h-3.5 w-3.5 shrink-0" />
              <span>{imageSearchNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setImageSearchNotice(null)}
              className="p-0.5 rounded-full hover:bg-circle-primary/20"
              title={t.common.close}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {albumError && (
          <div className="pointer-events-auto flex items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-400 max-w-4xl w-full backdrop-blur-md">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{albumError}</span>
            </div>
            <button
              type="button"
              onClick={() => setAlbumError(null)}
              className="p-0.5 rounded-full hover:bg-rose-500/20"
              title={t.common.dismiss}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Scroll-under Content Layer */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-28 lg:pt-20 pb-12">
        {/* =================================================================== */}
        {/* TAB 1: FILE PHƯƠNG TIỆN (ALBUM CUỘN NGANG + TẤT CẢ FILE CỘT DỌC)   */}
        {/* =================================================================== */}
        {activeTab === 'media' && (
          <div className="w-full space-y-7">
            {/* ------------------------------------------------------------- */}
            {/* SECTION 1: ALBUM (Cuộn ngang - Horizontal Carousel)           */}
            {/* ------------------------------------------------------------- */}
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-circle-primary shrink-0" />
                  <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {t.collab.subtabAlbums}
                  </h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-circle-wash dark:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted">
                    {filteredAlbums.length}
                  </span>
                  {/* Dấu cộng tạo album bên cạnh chữ Album */}
                  <button
                    type="button"
                    onClick={() => {
                      setCreateError(null);
                      setIsCreateModalOpen(true);
                    }}
                    title={t.collab.createAlbum}
                    className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-circle-primary/10 hover:bg-circle-primary text-circle-primary hover:text-white transition-all active:scale-95 cursor-pointer ml-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Album Horizontal Scroll Container */}
              {isLoadingAlbums ? (
                <div className="h-36 flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-circle-slate dark:text-circle-dark-muted" />
                </div>
              ) : (
                <div className="relative w-full group/albumCarousel">
                  {/* Floating Left Arrow (Mũi tên ở đầu bên trái) */}
                  {canScrollLeft && (
                    <button
                      type="button"
                      onClick={() => handleScrollAlbums('left')}
                      aria-label="Cuộn sang trái"
                      className="absolute left-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline/90 dark:border-circle-dark-hairline shadow-lg flex items-center justify-center text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:scale-110 active:scale-95 transition-all cursor-pointer backdrop-blur-md"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  )}

                  <div
                    ref={albumScrollRef}
                    onScroll={checkAlbumScroll}
                    className="flex items-center gap-3.5 overflow-x-auto pb-3 pt-1 scrollbar-none scroll-smooth"
                  >
                    {/* First card: Quick Create Album card (only shown when 0 albums) */}
                    {filteredAlbums.length === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCreateError(null);
                          setIsCreateModalOpen(true);
                        }}
                        className="group shrink-0 w-36 sm:w-44 h-36 rounded-2xl border-2 border-dashed border-circle-hairline dark:border-circle-dark-hairline hover:border-circle-primary/60 bg-white/40 dark:bg-circle-dark-surface/40 hover:bg-circle-primary/5 flex flex-col items-center justify-center gap-2 p-3 text-center transition-all cursor-pointer"
                      >
                        <div className="h-9 w-9 rounded-full bg-circle-primary/10 group-hover:bg-circle-primary text-circle-primary group-hover:text-white flex items-center justify-center transition-all">
                          <Plus className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-primary">
                          {t.collab.createAlbum}
                        </span>
                      </button>
                    )}

                    {/* Album cards */}
                    {filteredAlbums.map((album) => {
                      const coverPhoto = album.photos?.[0]?.fileUrl;
                      const isCoverBroken = Boolean(brokenCovers[album.id]);
                      const photoCount = album._count?.photos || album.photos?.length || 0;
                      const creatorUser = album.creator?.user;
                      const creatorName =
                        creatorUser?.profile?.displayName ||
                        album.creator?.nickname ||
                        t.collab.memberDefault;
                      const creatorAvatar = creatorUser?.profile?.avatarUrl;

                      return (
                        <div
                          key={album.id}
                          onClick={() => {
                            setConfirmDeleteAlbumId(null);
                            setAlbumError(null);
                            setSelectedAlbumId(album.id);
                          }}
                          className="group shrink-0 w-44 sm:w-52 h-36 rounded-2xl border border-circle-hairline/80 dark:border-circle-dark-hairline/80 bg-white dark:bg-circle-dark-canvas overflow-hidden cursor-pointer shadow-2xs hover:shadow-md transition-all hover:border-circle-sage/50 relative flex flex-col justify-end p-3"
                        >
                          {coverPhoto && !isCoverBroken ? (
                            <img
                              src={coverPhoto}
                              alt={album.albumTitle}
                              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              loading="lazy"
                              onError={() =>
                                setBrokenCovers((prev) => ({ ...prev, [album.id]: true }))
                              }
                            />
                          ) : (
                            <div className="absolute inset-0 w-full h-full bg-circle-wash dark:bg-circle-dark-wash flex items-center justify-center text-circle-slate dark:text-circle-dark-muted opacity-40">
                              <FolderOpen className="h-8 w-8" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                          <div className="absolute top-2 right-2 rounded-lg bg-black/60 backdrop-blur-sm px-2 py-0.5 text-[10px] font-semibold text-white">
                            {t.collab.photosCount.replace('{count}', String(photoCount))}
                          </div>
                          <div className="relative z-10">
                            <h4 className="text-xs sm:text-sm font-bold text-white truncate drop-shadow-xs">
                              {album.albumTitle}
                            </h4>
                            {album.description && (
                              <p className="text-[10px] text-white/70 line-clamp-1 mt-0.5">
                                {album.description}
                              </p>
                            )}
                            <div className="flex items-center justify-between text-[10px] text-white/70 mt-1 pt-0.5">
                              <span className="truncate max-w-[60%] drop-shadow-xs">
                                {t.collab.pollCreatedBy.replace('{name}', creatorName)}
                              </span>
                              <span className="shrink-0 drop-shadow-xs">
                                {new Date(album.updatedAt).toLocaleDateString(dateLocale)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Floating Right Arrow (Mũi tên ở đầu bên phải) */}
                  {canScrollRight && (
                    <button
                      type="button"
                      onClick={() => handleScrollAlbums('right')}
                      aria-label="Cuộn sang phải"
                      className="absolute right-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline/90 dark:border-circle-dark-hairline shadow-lg flex items-center justify-center text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:scale-110 active:scale-95 transition-all cursor-pointer backdrop-blur-md"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* ------------------------------------------------------------- */}
            {/* SECTION 2: TẤT CẢ FILE PHƯƠNG TIỆN (Lưới cột dọc trải dài)     */}
            {/* ------------------------------------------------------------- */}
            <div>
              <div className="flex items-center justify-between gap-3 mb-3 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-circle-primary shrink-0" />
                  <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {t.collab.subtabAllMedia}
                  </h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-circle-wash dark:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted">
                    {filteredMediaItems.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isMediaSelectMode) {
                        handleExitMediaSelect();
                      } else {
                        setIsMediaSelectMode(true);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full text-xs font-semibold transition-all active:scale-95 cursor-pointer shrink-0 ${
                      isMediaSelectMode
                        ? 'bg-circle-primary text-white hover:bg-circle-sage shadow-xs'
                        : 'bg-circle-wash dark:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary dark:hover:text-circle-primary hover:bg-circle-primary/10'
                    }`}
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span>{t.collab.selectAction}</span>
                  </button>
                </div>
              </div>

              {isLoadingHub ? (
                <div className="flex-1 flex items-center justify-center py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-circle-slate dark:text-circle-dark-muted" />
                </div>
              ) : hubUnavailable ? hubLoadError : filteredMediaItems.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 w-full">
                  {filteredMediaItems.map((item) => {
                    const senderUser = item.uploader?.user;
                    const senderName =
                      senderUser?.profile?.displayName ||
                      item.uploader?.nickname ||
                      t.collab.memberDefault;
                    const senderAvatar = senderUser?.profile?.avatarUrl;

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          if (isMediaSelectMode) {
                            toggleMediaSelect(item.id);
                          } else {
                            setPreviewHubId(item.id);
                          }
                        }}
                        className={`group relative aspect-square rounded-2xl bg-circle-wash dark:bg-circle-dark-wash cursor-pointer border border-circle-hairline/80 dark:border-circle-dark-hairline/80 shadow-2xs hover:shadow-md transition-all hover:border-circle-primary/50 ${
                          openMenuId === item.id ? 'z-30' : ''
                        }`}
                      >
                        <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
                          <HubMediaThumbnail url={item.fileUrl.split('#')[0] || item.fileUrl}
                            video={(item.mediaKind || mediaHubKind(item.fileName, item.fileUrl)) === 'video'}
                            label={item.caption || t.collab.albumPhotoFallback} playLabel={t.collab.mediaHubPlayVideo} />
                          {/* Hover/Hold bottom strip: "Tạo bởi [Tên]" on left, date on right, same font */}
                          <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-200 flex items-center justify-between text-[10px] text-white/90">
                            <span className="truncate max-w-[62%] font-medium drop-shadow-xs">
                              {t.collab.pollCreatedBy.replace('{name}', senderName)}
                            </span>
                            <span className="shrink-0 text-white/75 drop-shadow-xs">
                              {new Date(item.createdAt).toLocaleDateString(dateLocale)}
                            </span>
                          </div>
                        </div>

                        {/* Top-left: Default state - only sender round avatar */}
                        <div className="absolute top-1.5 left-1.5 z-10 flex items-center pointer-events-none">
                          {senderAvatar ? (
                            <img
                              src={senderAvatar}
                              alt=""
                              className="h-[18px] w-[18px] rounded-full object-cover border border-white/90 dark:border-circle-dark-surface/90 shadow-xs"
                            />
                          ) : (
                            <div className="h-[18px] w-[18px] rounded-full bg-circle-primary text-white flex items-center justify-center text-[9px] font-bold border border-white/90 dark:border-circle-dark-surface/90 shadow-xs">
                              {senderName.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>

                        {/* Top-right: Select checkbox when in select mode */}
                        {isMediaSelectMode && (
                          <div className="absolute top-2 right-2 z-20 pointer-events-none">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                                selectedMediaIds.has(item.id)
                                  ? 'bg-circle-primary text-white shadow-md'
                                  : 'bg-black/40 backdrop-blur-sm border-2 border-white/80'
                              }`}
                            >
                              {selectedMediaIds.has(item.id) && (
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              )}
                            </div>
                          </div>
                        )}

                        {/* Top-right: 3-dots action button on hover (when not in select mode) */}
                        {!isMediaSelectMode && (
                          <div
                            className="absolute top-2 right-2 z-20"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuId(openMenuId === item.id ? null : item.id)
                              }
                              className={`h-7 w-7 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-95 cursor-pointer ${
                                openMenuId === item.id
                                  ? 'opacity-100'
                                  : 'opacity-0 group-hover:opacity-100'
                              }`}
                              title={t.collab.moreOptions}
                            >
                              <MoreVertical className="h-3.5 w-3.5" />
                            </button>

                            {openMenuId === item.id && (
                              <MediaItemActionMenu
                                type="media"
                                onCopy={() => handleCopyMedia(item.fileUrl)}
                                onViewOriginal={item.messageId ? () =>
                                  handleViewOriginalMessage(item.channelId, item.messageId)
                                  : undefined}
                                onDownload={() =>
                                  handleDownloadFile(item.fileUrl, item.fileName)
                                }
                                onDeleteForMe={() => setPendingDeleteForMeItem(item)}
                                onRecall={item.messageId && user?.id && (item.uploader?.userId || item.uploader?.user?.id) === user.id
                                  ? () => setPendingRecallItem(item) : undefined}
                                onClose={() => setOpenMenuId(null)}
                                t={t}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-circle-hairline dark:border-circle-dark-hairline bg-white/40 dark:bg-circle-dark-surface/40 max-w-2xl mx-auto">
                  <ImageIcon className="h-12 w-12 text-circle-slate dark:text-circle-dark-muted opacity-40 mb-3" />
                  <h4 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
                    {hasUnfilteredHubItems ? t.collab.mediaHubNoResults : t.collab.emptyAllMediaTitle}
                  </h4>
                  <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1 max-w-sm">
                    {!hasUnfilteredHubItems && t.collab.emptyAllMediaDesc}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: FILE LIÊN KẾT */}
        {/* =================================================================== */}
        {activeTab === 'links' && (
          <div className="w-full">
            {isLoadingHub ? (
              <div className="flex-1 flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-circle-slate dark:text-circle-dark-muted" />
              </div>
            ) : hubUnavailable ? hubLoadError : filteredLinkItems.length > 0 ? (
              <div className="w-full divide-y divide-circle-hairline/70 dark:divide-circle-dark-hairline/70">
                {filteredLinkItems.map((link) => (
                  <div
                    key={link.id}
                    onClick={() => window.open(link.url, '_blank', 'noopener,noreferrer')}
                    className="group flex items-center justify-between gap-4 py-3.5 px-3 hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/50 transition-colors cursor-pointer rounded-lg"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center bg-circle-primary/10 text-circle-primary shrink-0">
                        <Globe className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-4">
                        <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text truncate sm:w-44 shrink-0">
                          {link.domain}
                        </span>
                        <span className="text-xs text-circle-slate dark:text-circle-dark-muted truncate flex-1 hover:text-circle-primary">
                          {link.url}
                        </span>
                      </div>
                      <div className="hidden md:flex items-center gap-3 text-[11px] text-circle-slate dark:text-circle-dark-muted shrink-0">
                        <span className="truncate max-w-[120px]">
                          {link.sender?.user?.profile?.displayName || t.collab.memberDefault}
                        </span>
                        <span>•</span>
                        <span>{new Date(link.sentAt).toLocaleDateString(dateLocale)}</span>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0 relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* 3-dots action button on hover */}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuId(openMenuId === link.id ? null : link.id)
                        }
                        className={`p-1.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text transition-all cursor-pointer ${
                          openMenuId === link.id
                            ? 'opacity-100 bg-circle-wash dark:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text'
                            : 'opacity-0 group-hover:opacity-100'
                        }`}
                        title={t.collab.moreOptions}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {openMenuId === link.id && (
                        <MediaItemActionMenu
                          type="link"
                          onCopy={() => handleCopyLink(link.id, link.url)}
                          onViewOriginal={() =>
                            handleViewOriginalMessage(
                              link.channelId,
                              link.messageId || link.id.split('-')[0],
                            )
                          }
                          onDeleteForMe={() => setPendingDeleteForMeItem(link)}
                          onRecall={link.messageId && accountId && (link.sender?.userId || link.sender?.user?.id) === accountId
                            ? () => setPendingRecallItem(link) : undefined}
                          onClose={() => setOpenMenuId(null)}
                          t={t}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-circle-hairline dark:border-circle-dark-hairline bg-white/40 dark:bg-circle-dark-surface/40 max-w-2xl mx-auto">
                <Link2 className="h-12 w-12 text-circle-slate dark:text-circle-dark-muted opacity-40 mb-3" />
                <h4 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
                  {hasUnfilteredHubItems ? t.collab.mediaHubNoResults : t.collab.emptyLinksTitle}
                </h4>
                <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1 max-w-sm">
                  {!hasUnfilteredHubItems && t.collab.emptyLinksDesc}
                </p>
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: FILE TÀI LIỆU */}
        {/* =================================================================== */}
        {activeTab === 'files' && (
          <div className="w-full">
            {isLoadingHub ? (
              <div className="flex-1 flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-circle-slate dark:text-circle-dark-muted" />
              </div>
            ) : hubUnavailable ? hubLoadError : filteredFileItems.length > 0 ? (
              <div className="w-full divide-y divide-circle-hairline/70 dark:divide-circle-dark-hairline/70">
                {filteredFileItems.map((file) => (
                  <div
                    key={file.id}
                    onClick={() =>
                      setPreviewHubId(file.id)
                    }
                    className="group flex items-center justify-between gap-4 py-3.5 px-3 hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/50 transition-colors cursor-pointer rounded-lg"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center border font-bold text-[11px] shrink-0 ${getFileExtColor(
                          file.extension,
                          file.fileName,
                        )}`}
                      >
                        {file.extension || 'FILE'}
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-4">
                        <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text truncate sm:w-60 shrink-0">
                          {file.fileName}
                        </span>
                        <span className="text-[11px] text-circle-slate dark:text-circle-dark-muted shrink-0">
                          {formatFileSize(file.fileSize)}
                        </span>
                      </div>
                      <div className="hidden md:flex items-center gap-3 text-[11px] text-circle-slate dark:text-circle-dark-muted shrink-0">
                        <span className="truncate max-w-[120px]">
                          {file.sender?.user?.profile?.displayName || t.collab.memberDefault}
                        </span>
                        <span>•</span>
                        <span>{new Date(file.sentAt).toLocaleDateString(dateLocale)}</span>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0 relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* 3-dots action button on hover */}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuId(openMenuId === file.id ? null : file.id)
                        }
                        className={`p-1.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text transition-all cursor-pointer ${
                          openMenuId === file.id
                            ? 'opacity-100 bg-circle-wash dark:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text'
                            : 'opacity-0 group-hover:opacity-100'
                        }`}
                        title={t.collab.moreOptions}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {openMenuId === file.id && (
                        <MediaItemActionMenu
                          type="file"
                          onViewOriginal={() =>
                            handleViewOriginalMessage(
                              file.channelId,
                              file.messageId || file.id,
                            )
                          }
                          onDownload={() =>
                            handleDownloadFile(file.fileUrl, file.fileName)
                          }
                          onDeleteForMe={() => setPendingDeleteForMeItem(file)}
                          onRecall={file.messageId && accountId && (file.sender?.userId || file.sender?.user?.id) === accountId
                            ? () => setPendingRecallItem(file) : undefined}
                          onClose={() => setOpenMenuId(null)}
                          t={t}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-circle-hairline dark:border-circle-dark-hairline bg-white/40 dark:bg-circle-dark-surface/40 max-w-2xl mx-auto">
                <FileText className="h-12 w-12 text-circle-slate dark:text-circle-dark-muted opacity-40 mb-3" />
                <h4 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
                  {hasUnfilteredHubItems ? t.collab.mediaHubNoResults : t.collab.emptyFilesTitle}
                </h4>
                <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1 max-w-sm">
                  {!hasUnfilteredHubItems && t.collab.emptyFilesDesc}
                </p>
              </div>
            )}
          </div>
        )}
        {loadMoreHub}
      </div>

      {/* Floating Bottom Action Bar cho Media Multi-select */}
      {isMediaSelectMode && (
        <div className="fixed bottom-6 inset-x-0 z-40 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-full backdrop-blur-2xl bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline/90 dark:border-white/15 shadow-2xl">
            <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
              {t.common.selectedCount.replace(
                '{count}',
                String(selectedMediaIds.size),
              )}
            </span>
            <div className="h-4 w-px bg-circle-hairline dark:bg-circle-dark-hairline" />
            <button
              type="button"
              disabled={selectedMediaIds.size === 0 || isDownloading}
              onClick={handleDownloadSelectedMedia}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-circle-primary hover:bg-circle-sage text-white text-xs font-bold shadow-xs transition-all disabled:opacity-40 active:scale-95 cursor-pointer"
            >
              {isDownloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{t.collab.savePhotosAction}</span>
            </button>
            <button
              type="button"
              onClick={handleExitMediaSelect}
              className="p-1 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate"
              title={t.common.cancel}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Create Album Modal */}
      {isCreateModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsCreateModalOpen(false);
              setCreateError(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-150"
        >
          <div className="w-full max-w-md rounded-2xl glass-sheet p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline mb-4">
              <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.collab.albumCreateModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setCreateError(null);
                }}
                className="p-1 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text"
                title={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAlbum} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-1">
                  {t.collab.albumNameRequiredLabel}
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t.collab.albumNameExample}
                  className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-3.5 py-2 text-xs text-circle-charcoal dark:text-circle-dark-text focus:outline-none focus:ring-1 focus:ring-circle-sage"
                />
              </div>

              {createError && (
                <div className="flex items-center gap-1.5 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 font-medium">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setCreateError(null);
                  }}
                  className="rounded-full px-4 h-9 text-xs sm:text-sm font-bold text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all active:scale-95 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={createAlbumMutation.isPending || !newTitle.trim()}
                  className="rounded-full bg-circle-primary hover:bg-circle-sage px-5 h-9 text-xs sm:text-sm font-bold text-white shadow-sm transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                >
                  {createAlbumMutation.isPending
                    ? t.collab.albumCreating
                    : t.collab.albumCreateSubmit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}




      {hubConfirmations}
      {hubPreview}
    </div>
  );
};
