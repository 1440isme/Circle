'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  AlertCircle,
  Loader2,
  Check,
  Search,
  History,
  Trash2,
} from 'lucide-react';
import { createCircleSchemas } from '@circle/shared';
import { PublicUserEntity } from '@circle/types';
import { useCreateCircleMutation } from '../../hooks/use-circle-queries';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { useAuth } from '../../context/AuthContext';
import { searchPublicUsersApi } from '../../lib/auth';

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

export const CreateCircleModal: React.FC = () => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const isCreateModalOpen = useCircleStore((s) => s.isCreateModalOpen);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);

  const [name, setName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<PublicUserEntity[]>([]);
  const [friendSearch, setFriendSearch] = useState('');
  const [searchResults, setSearchResults] = useState<PublicUserEntity[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [recentUsers, setRecentUsers] = useState<PublicUserEntity[]>([]);
  const [isPrivate, setIsPrivate] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const searchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const createCircleMutation = useCreateCircleMutation();

  const handleClose = useCallback(() => {
    setFieldErrors({});
    setServerError(null);
    setName('');
    setSelectedUsers([]);
    setFriendSearch('');
    setSearchResults([]);
    setIsSearching(false);
    setIsPrivate(false);
    setCreateModalOpen(false);
  }, [setCreateModalOpen]);

  useEffect(() => {
    if (isCreateModalOpen) {
      setRecentUsers(getLocalRecentSearches(user?.id));
    }
  }, [isCreateModalOpen, user?.id]);

  useEffect(() => {
    const query = friendSearch.trim();
    if (!query) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }

    searchTimerRef.current = setTimeout(async () => {
      try {
        const results = await searchPublicUsersApi(query);
        setSearchResults(results || []);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [friendSearch]);

  useEffect(() => {
    if (!isCreateModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreateModalOpen, handleClose]);

  if (!isCreateModalOpen) {
    return null;
  }

  const handleToggleUser = (targetUser: PublicUserEntity) => {
    setSelectedUsers((prev) => {
      const exists = prev.some((u) => u.id === targetUser.id);
      if (exists) {
        return prev.filter((u) => u.id !== targetUser.id);
      } else {
        if (prev.length >= 99) {
          setServerError('Vòng tròn đạt giới hạn tối đa 100 thành viên');
          return prev;
        }
        saveLocalRecentUser(targetUser, user?.id);
        setRecentUsers(getLocalRecentSearches(user?.id));
        return [...prev, targetUser];
      }
    });
    if (fieldErrors.name) {
      setFieldErrors((prev) => ({ ...prev, name: '' }));
    }
  };

  const handleRemoveSelected = (userId: string) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== userId));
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

  const selectedFriendIds = selectedUsers.map((u) => u.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setFieldErrors({});

    const { createCircleSchema } = createCircleSchemas(locale);

    const payload = {
      name: name.trim(),
      ...(selectedFriendIds.length > 0 ? { memberIds: selectedFriendIds } : {}),
      isPrivate,
      maxMembers: 100,
    };

    const validationResult = createCircleSchema.safeParse(payload);

    if (!validationResult.success) {
      const errors: Record<string, string> = {};
      validationResult.error.issues.forEach((err) => {
        const fieldName = err.path[0] as string;
        if (fieldName && !errors[fieldName]) {
          errors[fieldName] = err.message;
        }
      });
      setFieldErrors(errors);
      return;
    }

    try {
      await createCircleMutation.mutateAsync(validationResult.data);
      handleClose();
    } catch (err: any) {
      setServerError(err?.message || t.circle.createError);
    }
  };

  const canSubmit = name.trim().length >= 2;

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && handleClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl glass-sheet p-6 sm:p-7 shadow-2xl transition-all"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-circle-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-circle-hairline dark:border-circle-dark-hairline">
          <h3
            id="create-circle-title"
            className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text"
          >
            {t.circle.createTitle}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.common.close}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-circle-canvas dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:text-circle-charcoal dark:hover:text-white transition-colors"
            title={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Server Error Alert */}
        {serverError && (
          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Field 1: Circle Name (Required) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
                {t.circle.nameLabel} <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-circle-slate dark:text-circle-dark-muted">
                {name.length}/50
              </span>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: '' }));
                }
              }}
              placeholder={t.circle.namePlaceholder}
              maxLength={50}
              required
              className={`w-full rounded-2xl border py-2.5 px-3.5 text-sm transition-all bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/50 dark:placeholder:text-circle-dark-muted/50 focus:bg-white dark:focus:bg-circle-dark-elevated focus:outline-none focus:ring-2 ${
                fieldErrors.name
                  ? 'border-rose-400 focus:border-rose-400 focus:ring-rose-200'
                  : 'border-circle-hairline dark:border-circle-dark-hairline focus:border-circle-sage focus:ring-circle-primary/20'
              }`}
            />
            {fieldErrors.name ? (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 pl-1">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          {/* Cần trưởng nhóm phê duyệt Toggle Switch */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/50 dark:bg-circle-dark-canvas/50">
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.circle.requireApprovalTitle}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setIsPrivate(!isPrivate)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                isPrivate ? 'bg-circle-primary' : 'bg-gray-300 dark:bg-gray-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  isPrivate ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Field 2: Select Members Section */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
                {t.circle.selectFriendsLabel}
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

            {/* Selected Members Chips */}
            {selectedUsers.length > 0 && (
              <div className="flex flex-wrap gap-1.5 p-2 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 max-h-24 overflow-y-auto">
                {selectedUsers.map((user) => (
                  <span
                    key={user.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-circle-dark-elevated px-2.5 py-1 text-[11px] font-medium text-circle-charcoal dark:text-circle-dark-text border border-circle-hairline dark:border-circle-dark-hairline shadow-2xs"
                  >
                    <span className="truncate max-w-[120px]">{user.displayName}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSelected(user.id)}
                      className="text-circle-slate dark:text-circle-dark-muted hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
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
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Dynamic Results / Recent Searches Container */}
            <div className="max-h-44 overflow-y-auto rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/40 dark:bg-circle-dark-canvas/40 p-1.5 space-y-1">
              {friendSearch.trim().length > 0 ? (
                /* Mode 1: Search Active */
                isSearching ? (
                  <div className="flex items-center justify-center p-4 text-xs text-circle-slate dark:text-circle-dark-muted gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-circle-sage dark:text-circle-primary" />
                    <span>{t.circle.loadingFriends}</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
                    {t.circle.noFriendsFound}
                  </div>
                ) : (
                  searchResults.map((user) => {
                    const isSelected = selectedUsers.some((u) => u.id === user.id);
                    return (
                      <div
                        key={user.id}
                        onClick={() => handleToggleUser(user)}
                        className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-circle-primary/15 dark:bg-circle-primary/20 text-circle-charcoal dark:text-circle-dark-text'
                            : 'hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/60 text-circle-charcoal dark:text-circle-dark-text'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-circle-primary/20 text-circle-sage dark:text-circle-primary text-xs font-bold overflow-hidden">
                            {user.avatarUrl ? (
                              <img
                                src={user.avatarUrl}
                                alt={user.displayName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              user.displayName.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <div className="truncate">
                            <p className="text-xs font-semibold truncate">
                              {user.displayName}
                            </p>
                            <p className="text-[10px] font-mono text-circle-sage dark:text-circle-primary truncate">
                              @{user.handle}
                            </p>
                          </div>
                        </div>

                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            isSelected
                              ? 'border-circle-sage dark:border-circle-primary bg-circle-sage dark:bg-circle-primary text-white dark:text-circle-charcoal'
                              : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface'
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                        </div>
                      </div>
                    );
                  })
                )
              ) : (
                /* Mode 2: Search Empty — Show Recent Searches OR clean prompt */
                recentUsers.length > 0 ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] text-circle-slate dark:text-circle-dark-muted font-medium">
                      <span className="flex items-center gap-1.5">
                        <History className="h-3 w-3" />
                        {t.circle.recentSearches}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearAllRecent}
                        className="text-[10px] hover:text-rose-500 transition-colors"
                      >
                        {t.circle.clearRecentSearches}
                      </button>
                    </div>
                    {recentUsers.map((user) => {
                      const isSelected = selectedUsers.some((u) => u.id === user.id);
                      return (
                        <div
                          key={user.id}
                          onClick={() => handleToggleUser(user)}
                          className={`group flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-circle-primary/15 dark:bg-circle-primary/20 text-circle-charcoal dark:text-circle-dark-text'
                              : 'hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/60 text-circle-charcoal dark:text-circle-dark-text'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-circle-primary/20 text-circle-sage dark:text-circle-primary text-xs font-bold overflow-hidden">
                              {user.avatarUrl ? (
                                <img
                                  src={user.avatarUrl}
                                  alt={user.displayName}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                user.displayName.slice(0, 2).toUpperCase()
                              )}
                            </div>
                            <div className="truncate">
                              <p className="text-xs font-semibold truncate">
                                {user.displayName}
                              </p>
                              <p className="text-[10px] font-mono text-circle-sage dark:text-circle-primary truncate">
                                @{user.handle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => handleRemoveRecent(e, user.id)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-circle-slate dark:text-circle-dark-muted hover:text-rose-500 transition-all"
                              title={t.common.delete}
                            >
                              <X className="h-3 w-3" />
                            </button>
                            <div
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                isSelected
                                  ? 'border-circle-sage dark:border-circle-primary bg-circle-sage dark:bg-circle-primary text-white dark:text-circle-charcoal'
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
                )
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline">
            <button
              type="button"
              onClick={() => {
                handleClose();
                setJoinModalOpen(true);
              }}
              className="text-xs text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-primary font-medium hover:underline transition-colors"
            >
              {t.circle.alreadyHaveInviteCode} <span className="font-semibold text-circle-sage dark:text-circle-primary">{t.home.joinWithCodeBtn}</span>
            </button>

            <button
              type="submit"
              disabled={createCircleMutation.isPending || !canSubmit}
              className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-full bg-circle-charcoal dark:bg-circle-primary px-6 py-2.5 text-xs font-semibold text-white dark:text-circle-charcoal shadow-sm hover:bg-circle-sage dark:hover:bg-circle-sage dark:hover:text-white transition-all disabled:opacity-50 disabled:pointer-events-none"
            >
              {createCircleMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>
                {createCircleMutation.isPending
                  ? t.circle.creatingCircle
                  : t.circle.createCircleSubmitBtn}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
