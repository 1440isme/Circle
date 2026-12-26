'use client';

import NextImage from 'next/image';
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { useLanguageStore } from '../../stores/language.store';

export interface CircleMemberProfileModalProps {
  member: {
    user?: {
      email?: string | null;
      profile?: {
        displayName?: string | null;
        handle?: string | null;
        bio?: string | null;
        avatarUrl?: string | null;
      } | null;
    } | null;
  } | null;
  onClose: () => void;
}

export const CircleMemberProfileModal: React.FC<CircleMemberProfileModalProps> = ({
  member,
  onClose,
}) => {
  const t = useLanguageStore((s) => s.t);
  const [previewAvatar, setPreviewAvatar] = useState<{ url: string; name: string } | null>(null);

  if (!member) return null;

  const displayName =
    member.user?.profile?.displayName || member.user?.email?.split('@')[0] || t.auth.member;
  const avatarUrl = member.user?.profile?.avatarUrl;

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            e.currentTarget.click();
          }
        }}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
        onClick={onClose}
      >
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              e.currentTarget.click();
            }
          }}
          className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline p-6 shadow-xl flex flex-col items-center text-center gap-3"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-circle-canvas dark:bg-circle-dark-elevated text-circle-charcoal dark:text-circle-dark-text hover:opacity-80 transition-opacity"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (avatarUrl) {
                setPreviewAvatar({ url: avatarUrl, name: displayName });
              }
            }}
            className="rounded-full focus:outline-none hover:opacity-90 transition-opacity"
          >
            <Avatar name={displayName} src={avatarUrl} size={76} />
          </button>
          <div>
            <h3 className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text">
              {displayName}
            </h3>
            {member.user?.profile?.handle && (
              <p className="text-xs font-semibold text-circle-sage mt-1">
                @{member.user.profile.handle}
              </p>
            )}
          </div>
          {member.user?.profile?.bio && (
            <p className="text-xs text-circle-charcoal dark:text-circle-dark-text leading-relaxed">
              {member.user.profile.bio}
            </p>
          )}
        </div>
      </div>

      {previewAvatar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewAvatar.name}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setPreviewAvatar(null)}
        >
          <NextImage unoptimized width={960} height={960}
            src={previewAvatar.url}
            alt={previewAvatar.name}
            loading="lazy"
            decoding="async"
            className="h-auto max-h-[85vh] max-w-[90vw] rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
};
