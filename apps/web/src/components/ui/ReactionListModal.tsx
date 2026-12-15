'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Smile } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { Emoji } from './Emoji';
import { Avatar } from './Avatar';

export interface NormalizedReactionItem {
  id?: string;
  emoji: string;
  name: string;
  avatarUrl?: string | null;
  createdAt?: string;
}

export interface ReactionListModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  reactions?: NormalizedReactionItem[] | any[];
  reactionCounts?: Record<string, number>;
  subtitle?: string;
  headerIcon?: React.ReactNode;
  filterTabs?: ReactionListFilter[];
  memberItems?: ReactionListMember[];
  emptyMessage?: string;
  footer?: React.ReactNode;
}

export interface ReactionListFilter {
  key: string;
  label?: string;
  count?: number;
  emptyMessage?: React.ReactNode;
}

export interface ReactionListMember {
  id: string;
  tabKey: string;
  name: string;
  avatarUrl?: string | null;
  badgeLabel: string;
  includeInAll?: boolean;
}

export function normalizeReactionItem(r: any, defaultName: string): NormalizedReactionItem {
  if (!r) return { emoji: '', name: defaultName };
  const emoji = r.emoji || '';
  const memberUser = r.member?.user;
  const profile = memberUser?.profile;
  const name =
    r.name ||
    r.member?.nickname ||
    profile?.displayName ||
    r.user?.displayName ||
    r.user?.profile?.displayName ||
    memberUser?.email?.split('@')[0] ||
    defaultName;
  const avatarUrl =
    r.avatarUrl !== undefined
      ? r.avatarUrl
      : profile?.avatarUrl || r.user?.avatarUrl || r.user?.profile?.avatarUrl || null;

  return {
    id: r.id,
    emoji,
    name,
    avatarUrl,
    createdAt: r.createdAt,
  };
}

export const ReactionListModal: React.FC<ReactionListModalProps> = ({
  isOpen,
  onClose,
  title,
  reactions = [],
  reactionCounts,
  subtitle,
  headerIcon,
  filterTabs,
  memberItems,
  emptyMessage,
  footer,
}) => {
  const t = useLanguageStore((s) => s.t);
  const titleId = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const isMemberList = memberItems !== undefined;
  const [selectedFilter, setSelectedFilter] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) setSelectedFilter(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isMemberList) return;
    const previousFocus = document.activeElement;
    closeButton.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isOpen, isMemberList]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const defaultName = t.chat?.defaultMemberName || t.collab?.memberDefault || 'Thành viên';
  const normalizedList: NormalizedReactionItem[] = reactions.map((r) =>
    normalizeReactionItem(r, defaultName),
  );

  // Compute reaction counts if not provided
  const computedCounts: Record<string, number> = reactionCounts
    ? { ...reactionCounts }
    : normalizedList.reduce<Record<string, number>>((acc, item) => {
        if (item.emoji) {
          acc[item.emoji] = (acc[item.emoji] || 0) + 1;
        }
        return acc;
      }, {});

  const tabs = filterTabs ?? Object.entries(computedCounts).map(([key, count]): ReactionListFilter => ({ key, count }));
  const activeTab = tabs.find((tab) => tab.key === selectedFilter);
  const allMembers = memberItems?.filter((member) => member.includeInAll !== false);
  const totalCount = allMembers?.length ?? Object.values(computedCounts).reduce((sum, count) => sum + count, 0);
  const filteredItems = memberItems
    ? activeTab ? memberItems.filter((member) => member.tabKey === activeTab.key) : allMembers ?? []
    : activeTab ? normalizedList.filter((item) => item.emoji === activeTab.key) : normalizedList;

  const headerTitle = title || t.chat?.reactorsListTitle || 'Người thả cảm xúc';

  const dialog = (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
      onClick={(e) => {
        if (memberItems) e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 ${memberItems ? 'z-[90]' : 'z-50'} flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn`}
    >
      <div
        className="relative w-full max-w-sm max-h-[80vh] flex flex-col rounded-3xl glass-sheet text-circle-charcoal dark:text-white shadow-2xl animate-scaleUp overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (!isMemberList || e.key !== 'Tab') return;
          const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
          const first = buttons[0];
          const last = buttons[buttons.length - 1];
          if (e.shiftKey && e.target === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && e.target === last) {
            e.preventDefault();
            first?.focus();
          }
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-circle-slate/10 dark:border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="shrink-0 text-circle-sage dark:text-circle-primary">
              {headerIcon ?? <Smile className="h-4 w-4" />}
            </span>
            <h3
              id={titleId}
              className="text-sm font-bold text-circle-charcoal dark:text-white"
            >
              {headerTitle}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-circle-primary/10 text-circle-sage dark:text-circle-primary font-semibold">
              {totalCount}
            </span>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label={t.common?.close || 'Đóng'}
            className="flex h-7 w-7 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {subtitle && (
          <p className="shrink-0 break-words px-5 pt-3 text-xs text-circle-slate dark:text-circle-dark-muted">{subtitle}</p>
        )}
        {(memberItems || tabs.length > 1) && tabs.length > 0 && (
          <div className="flex items-center gap-1.5 px-4 py-2 border-b border-circle-slate/10 dark:border-white/10 overflow-x-auto custom-scrollbar">
            <button
              type="button"
              aria-pressed={!activeTab}
              onClick={() => setSelectedFilter(null)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-all shrink-0 ${
                !activeTab
                  ? 'bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas shadow-xs'
                  : 'text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
              }`}
            >
              <span>{t.moments?.viewAll || t.common?.all || 'Tất cả'}</span>
              <span>{totalCount}</span>
            </button>
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={activeTab?.key === tab.key}
                title={tab.label}
                onClick={() => setSelectedFilter(tab.key)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-all shrink-0 ${
                  activeTab?.key === tab.key
                    ? 'bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas shadow-xs'
                    : 'text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                }`}
              >
                {tab.label ? <span className="max-w-40 truncate">{tab.label}</span> : <Emoji emoji={tab.key} size={14} />}
                {tab.count !== undefined && <span>{tab.count}</span>}
              </button>
            ))}
          </div>
        )}

        {/* Reaction List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
          {filteredItems.length > 0 ? (
            filteredItems.map((r, idx) => {
              const name = r.name;
              const avatar = r.avatarUrl;

              return (
                <div
                  key={r.id || `reaction-${idx}`}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-circle-canvas/40 dark:bg-circle-dark-canvas/40 hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Avatar
                      name={name}
                      src={avatar}
                      size={32}
                      variant="user"
                    />
                    <span className="text-xs font-semibold text-circle-charcoal dark:text-white truncate">
                      {name}
                    </span>
                  </div>

                  {'badgeLabel' in r ? (
                    <span title={r.badgeLabel} className="max-w-[45%] truncate rounded-full bg-circle-primary/10 px-2.5 py-1 text-xs font-semibold text-circle-sage dark:text-circle-primary">
                      {r.badgeLabel}
                    </span>
                  ) : (
                    <div className="shrink-0 flex items-center justify-center h-7 w-7 rounded-full bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline shadow-2xs">
                      <Emoji emoji={r.emoji} size={16} />
                    </div>
                  )}
                </div>
              );
            })
          ) : !memberItems && tabs.length > 0 ? (
            // Fallback if individual reactor records are not loaded yet: show emoji summary counts
            <div className="space-y-2 py-2">
              {tabs.map(({ key: emoji }) => (
                <div
                  key={emoji}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-circle-canvas/40 dark:bg-circle-dark-canvas/40"
                >
                  <div className="flex items-center gap-2">
                    <Emoji emoji={emoji} size={20} />
                    <span className="text-xs text-circle-slate dark:text-circle-dark-muted font-medium">
                      {computedCounts[emoji]} {(t.chat as any)?.reactionsCountSuffix || ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
              <div aria-hidden="true" className="mb-2 flex justify-center opacity-30">
                {headerIcon ?? <Smile className="h-8 w-8" />}
              </div>
              <div>{activeTab?.emptyMessage ?? emptyMessage ?? t.chat.noReactionsYet}</div>
            </div>
          )}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-circle-hairline px-5 py-3 dark:border-circle-dark-hairline">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
  return memberItems ? createPortal(dialog, document.body) : dialog;
};
