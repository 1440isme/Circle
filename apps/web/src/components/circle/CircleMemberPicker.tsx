'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Loader2, Check, Search, History } from 'lucide-react';
import { PublicUserEntity } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { Avatar } from '../ui/Avatar';

const getRecentSearchesKey = (userId?: string) =>
  userId ? `circle_recent_user_searches_${userId}` : 'circle_recent_user_searches';

function getLocalRecentSearches(userId?: string): PublicUserEntity[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getRecentSearchesKey(userId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalRecentUser(user: PublicUserEntity, userId?: string) {
  if (typeof window === 'undefined') return;
  try {
    const current = getLocalRecentSearches(userId).filter((u) => u.id !== user.id);
    const updated = [user, ...current].slice(0, 8);
    localStorage.setItem(getRecentSearchesKey(userId), JSON.stringify(updated));
  } catch {}
}

function removeLocalRecentUser(targetUserId: string, userId?: string): PublicUserEntity[] {
  if (typeof window === 'undefined') return [];
  try {
    const updated = getLocalRecentSearches(userId).filter((u) => u.id !== targetUserId);
    localStorage.setItem(getRecentSearchesKey(userId), JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

function clearLocalRecentSearches(userId?: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(getRecentSearchesKey(userId));
  } catch {}
}

export interface CircleMemberPickerProps {
  selectedUsers: PublicUserEntity[];
  onChange: (users: PublicUserEntity[]) => void;
  maxSelectable: number;
  onLimitReached?: () => void;
  excludeUserIds?: string[];
  label?: string;
  isOpen?: boolean;
}

export const CircleMemberPicker: React.FC<CircleMemberPickerProps> = ({
  selectedUsers,
  onChange,
  maxSelectable,
  onLimitReached,
  excludeUserIds = [],
  label,
  isOpen = true,
}) => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);

  const [friendSearch, setFriendSearch] = useState('');
  const [searchResults, setSearchResults] = useState<PublicUserEntity[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [recentUsers, setRecentUsers] = useState<PublicUserEntity[]>([]);

  const searchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const searchRequestSeqRef = useRef(0);

  useEffect(() => {
    if (isOpen) {
      setRecentUsers(getLocalRecentSearches(user?.id));
    } else {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      searchRequestSeqRef.current += 1;
      setFriendSearch('');
      setSearchResults([]);
      setIsSearching(false);
    }
  }, [isOpen, user?.id]);

  useEffect(() => {
    const query = friendSearch.trim();
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    if (!query) {
      searchRequestSeqRef.current += 1;
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const requestSeq = ++searchRequestSeqRef.current;

    searchTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      try {
        const res = await apiRequest<PublicUserEntity[]>(
          `/auth/users/search?q=${encodeURIComponent(query)}`,
          { method: 'GET', signal: controller.signal },
        );
        if (requestSeq !== searchRequestSeqRef.current) return;
        setSearchResults(res.data || []);
      } catch (err: any) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        if (requestSeq !== searchRequestSeqRef.current) return;
        setSearchResults([]);
      } finally {
        if (requestSeq === searchRequestSeqRef.current) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
        searchTimerRef.current = null;
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [friendSearch]);

  const excludedSet = new Set(excludeUserIds);
  const availableSearchResults = searchResults.filter((u) => !excludedSet.has(u.id));
  const availableRecentUsers = recentUsers.filter((u) => !excludedSet.has(u.id));

  const handleToggleUser = (targetUser: PublicUserEntity) => {
    const exists = selectedUsers.some((u) => u.id === targetUser.id);
    if (exists) {
      onChange(selectedUsers.filter((u) => u.id !== targetUser.id));
      return;
    }
    if (selectedUsers.length >= maxSelectable) {
      onLimitReached?.();
      return;
    }
    saveLocalRecentUser(targetUser, user?.id);
    setRecentUsers(getLocalRecentSearches(user?.id));
    onChange([...selectedUsers, targetUser]);
  };

  const handleRemoveSelected = (userId: string) => {
    onChange(selectedUsers.filter((u) => u.id !== userId));
  };

  const handleRemoveRecent = (e: React.MouseEvent, targetUserId: string) => {
    e.stopPropagation();
    const updated = removeLocalRecentUser(targetUserId, user?.id);
    setRecentUsers(updated);
  };

  const handleClearAllRecent = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearLocalRecentSearches(user?.id);
    setRecentUsers([]);
  };

  return (
    <div className="space-y-2 pt-1">
      {label && (
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
            {label}
          </label>
          {selectedUsers.length > 0 && (
            <span className="rounded-full bg-circle-primary/20 dark:bg-circle-primary/10 px-2.5 py-0.5 text-[10px] font-semibold text-circle-sage dark:text-circle-primary">
              {t.circle.selectedFriendsCount.replace(
                '{count}',
                String(selectedUsers.length),
              )}
            </span>
          )}
        </div>
      )}

      {/* Selected Members Chips */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-2 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 max-h-24 overflow-y-auto">
          {selectedUsers.map((selected) => (
            <span
              key={selected.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-circle-dark-elevated px-2.5 py-1 text-[11px] font-medium text-circle-charcoal dark:text-circle-dark-text border border-circle-hairline dark:border-circle-dark-hairline shadow-2xs"
            >
              <span className="truncate max-w-[120px]">{selected.displayName}</span>
              <button
                type="button"
                onClick={() => handleRemoveSelected(selected.id)}
                className="text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger dark:hover:text-circle-danger transition-colors"
                aria-label={t.common.delete}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Member Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-circle-slate dark:text-circle-dark-muted" />
        <input
          type="text"
          value={friendSearch}
          onChange={(e) => setFriendSearch(e.target.value)}
          placeholder={t.circle.friendsSearchPlaceholder}
          className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas py-2 pl-9 pr-8 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/50 dark:placeholder:text-circle-dark-muted/50 focus:bg-white dark:focus:bg-circle-dark-elevated focus:outline-none focus:ring-1 focus:ring-circle-sage"
        />
        {friendSearch.length > 0 && (
          <button
            type="button"
            onClick={() => setFriendSearch('')}
            aria-label={t.common.close}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Dynamic Results / Recent Searches Container */}
      <div className="max-h-44 overflow-y-auto rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/40 dark:bg-circle-dark-canvas/40 p-1.5 space-y-1">
        {friendSearch.trim().length > 0 ? (
          isSearching ? (
            <div className="flex items-center justify-center p-4 text-xs text-circle-slate dark:text-circle-dark-muted gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-circle-sage dark:text-circle-primary" />
              <span>{t.circle.loadingFriends}</span>
            </div>
          ) : availableSearchResults.length === 0 ? (
            <div className="p-4 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
              {t.circle.noSelectableFriends}
            </div>
          ) : (
            availableSearchResults.map((candidate) => {
              const isSelected = selectedUsers.some((u) => u.id === candidate.id);
              return (
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                  key={candidate.id}
                  onClick={() => handleToggleUser(candidate)}
                  className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-circle-primary/15 dark:bg-circle-primary/20 text-circle-charcoal dark:text-circle-dark-text'
                      : 'hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/60 text-circle-charcoal dark:text-circle-dark-text'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={candidate.displayName} src={candidate.avatarUrl} size={32} variant="user" />
                    <div className="truncate">
                      <p className="text-xs font-semibold truncate">
                        {candidate.displayName}
                      </p>
                      <p className="text-[10px] font-mono text-circle-sage dark:text-circle-primary truncate">
                        @{candidate.handle}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      isSelected
                        ? 'border-circle-sage dark:border-circle-dark-primary bg-circle-sage dark:bg-circle-dark-primary text-white dark:text-circle-dark-canvas'
                        : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface'
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                  </div>
                </div>
              );
            })
          )
        ) : availableRecentUsers.length > 0 ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between px-2 py-1 text-[11px] text-circle-slate dark:text-circle-dark-muted font-medium">
              <span className="flex items-center gap-1.5">
                <History className="h-3 w-3" />
                {t.circle.recentSearches}
              </span>
              <button
                type="button"
                onClick={handleClearAllRecent}
                className="text-[10px] hover:text-circle-danger transition-colors"
              >
                {t.circle.clearRecentSearches}
              </button>
            </div>
            {availableRecentUsers.map((candidate) => {
              const isSelected = selectedUsers.some((u) => u.id === candidate.id);
              return (
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                  key={candidate.id}
                  onClick={() => handleToggleUser(candidate)}
                  className={`group flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-circle-primary/15 dark:bg-circle-primary/20 text-circle-charcoal dark:text-circle-dark-text'
                      : 'hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/60 text-circle-charcoal dark:text-circle-dark-text'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={candidate.displayName} src={candidate.avatarUrl} size={32} variant="user" />
                    <div className="truncate">
                      <p className="text-xs font-semibold truncate">
                        {candidate.displayName}
                      </p>
                      <p className="text-[10px] font-mono text-circle-sage dark:text-circle-primary truncate">
                        @{candidate.handle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleRemoveRecent(e, candidate.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger transition-all"
                      title={t.common.delete}
                      aria-label={t.common.delete}
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isSelected
                          ? 'border-circle-sage dark:border-circle-dark-primary bg-circle-sage dark:bg-circle-dark-primary text-white dark:text-circle-dark-canvas'
                          : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-5 text-center text-xs text-circle-slate dark:text-circle-dark-muted flex flex-col items-center justify-center gap-1.5">
            <Search className="h-4 w-4 opacity-40 text-circle-slate dark:text-circle-dark-muted" />
            <span>{t.circle.searchPrompt}</span>
          </div>
        )}
      </div>
    </div>
  );
};
