'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { X, AlertCircle, Loader2 } from 'lucide-react';
import { CIRCLE_MAX_MEMBERS, createCircleSchemas } from '@circle/shared';
import { PublicUserEntity } from '@circle/types';
import { useCreateCircleMutation } from '../../hooks/use-circle-queries';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { CircleMemberPicker } from './CircleMemberPicker';

export const CreateCircleModal: React.FC = () => {
  const router = useRouter();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const isCreateModalOpen = useCircleStore((s) => s.isCreateModalOpen);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);

  const [name, setName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<PublicUserEntity[]>([]);
  const [isPrivate, setIsPrivate] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const createCircleMutation = useCreateCircleMutation();

  const handleClose = useCallback(() => {
    setFieldErrors({});
    setServerError(null);
    setName('');
    setSelectedUsers([]);
    setIsPrivate(false);
    setCreateModalOpen(false);
  }, [setCreateModalOpen]);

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
      maxMembers: CIRCLE_MAX_MEMBERS,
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
      router.push('/chat');
    } catch (err: any) {
      setServerError(err?.message || t.circle.createError);
    }
  };

  const canSubmit = name.trim().length >= 2;

  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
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
          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-circle-danger/30 dark:border-circle-dark-danger/35 bg-circle-danger/10 dark:bg-circle-dark-danger/15 p-3 text-xs text-circle-danger dark:text-circle-dark-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Field 1: Circle Name (Required) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
                {t.circle.nameLabel} <span className="text-circle-danger">*</span>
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
                  ? 'border-circle-danger focus:border-circle-danger focus:ring-circle-danger'
                  : 'border-circle-hairline dark:border-circle-dark-hairline focus:border-circle-sage focus:ring-circle-primary/20'
              }`}
            />
            {fieldErrors.name ? (
              <p className="text-[11px] text-circle-danger dark:text-circle-dark-danger pl-1">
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
                isPrivate ? 'bg-circle-primary' : 'bg-circle-hairline dark:bg-circle-dark-surface'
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
          <CircleMemberPicker
            label={t.circle.selectFriendsLabel}
            selectedUsers={selectedUsers}
            onChange={(users) => {
              setSelectedUsers(users);
              if (fieldErrors.name) {
                setFieldErrors((prev) => ({ ...prev, name: '' }));
              }
            }}
            maxSelectable={CIRCLE_MAX_MEMBERS - 1}
            onLimitReached={() =>
              setServerError(
                t.circle.memberSelectionLimit.replace('{max}', String(CIRCLE_MAX_MEMBERS - 1)),
              )
            }
            isOpen={isCreateModalOpen}
          />

          {/* Action Buttons */}
          <div className="flex flex-row max-[520px]:flex-col items-center max-[520px]:items-stretch justify-between gap-4 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline">
            <button
              type="button"
              onClick={() => {
                handleClose();
                setJoinModalOpen(true);
              }}
              className="shrink-0 whitespace-nowrap text-xs text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-primary font-medium hover:underline transition-colors"
            >
              {t.circle.alreadyHaveInviteCode} <span className="font-semibold text-circle-sage dark:text-circle-primary">{t.home.joinWithCodeBtn}</span>
            </button>

            <button
              type="submit"
              disabled={createCircleMutation.isPending || !canSubmit}
              className="w-full sm:w-auto h-10 shrink-0 flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-circle-charcoal dark:bg-circle-dark-primary px-6 text-xs font-semibold text-white dark:text-circle-dark-canvas shadow-sm hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover transition-all disabled:opacity-50 disabled:pointer-events-none"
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
