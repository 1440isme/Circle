import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Check,
  Loader2,
  Camera,
  Pencil,
  ArrowLeft,
  Calendar,
  AtSign,
  MoreVertical,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguageStore } from '../../stores/language.store';
import { useUpdateProfileMutation } from '../../hooks/use-auth-mutations';
import { useUploadMedia } from '../../hooks/use-upload-media';
import { createPreviewUrl, revokePreviewUrl } from '../../lib/image-optimizer';
import { Avatar } from '../ui/Avatar';
import { MediaPreviewModal } from '../ui/MediaPreviewModal';
import { SquareImageCropper } from '../ui/SquareImageCropper';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ModalMode = 'view' | 'edit';

function formatDate(dateString?: string | null, locale: 'vi' | 'en' = 'vi'): string {
  if (!dateString) return '';
  try {
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return '';
  }
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const updateProfileMutation = useUpdateProfileMutation();

  const [mode, setMode] = useState<ModalMode>('view');
  const [previewAvatarOpen, setPreviewAvatarOpen] = useState(false);
  const [previewMenuOpen, setPreviewMenuOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { uploadMedia } = useUploadMedia();
  const avatarFileInputRef = React.useRef<HTMLInputElement>(null);
  const previewMenuRef = React.useRef<HTMLDivElement>(null);
  const [pendingCrop, setPendingCrop] = useState<{ file: File; url: string } | null>(null);

  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (pendingCrop) {
      revokePreviewUrl(pendingCrop.url);
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setPendingCrop({
      file,
      url: createPreviewUrl(file),
    });
    e.target.value = '';
  };

  const clearPendingCrop = useCallback(() => {
    if (pendingCrop) {
      revokePreviewUrl(pendingCrop.url);
      setPendingCrop(null);
    }
  }, [pendingCrop]);

  const handleClose = useCallback(() => {
    clearPendingCrop();
    setPreviewAvatarOpen(false);
    setPreviewMenuOpen(false);
    onClose();
  }, [clearPendingCrop, onClose]);

  useEffect(() => {
    if (!isOpen || previewAvatarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, previewAvatarOpen, handleClose]);

  useEffect(() => {
    if (!previewMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (previewMenuRef.current && !previewMenuRef.current.contains(e.target as Node)) {
        setPreviewMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [previewMenuOpen]);

  useEffect(() => {
    if (user && isOpen) {
      setDisplayName(user.profile?.displayName || user.email.split('@')[0]);
      setHandle(user.profile?.handle || '');
      setBio(user.profile?.bio || '');
      const rawDob = user.profile?.dateOfBirth;
      if (rawDob) {
        try {
          const d = new Date(rawDob);
          setDateOfBirth(d.toISOString().split('T')[0]);
        } catch {
          setDateOfBirth('');
        }
      } else {
        setDateOfBirth('');
      }
      setSuccessMessage(null);
      setErrorMessage(null);
      setMode('view');
    }
  }, [user, isOpen]);

  if (!isOpen || !user) return null;

  const currentDisplayName = user.profile?.displayName || user.email.split('@')[0];
  const currentHandle = user.profile?.handle || `user_${user.id.slice(-6)}`;
  const currentAvatarUrl = user.profile?.avatarUrl;
  const currentBio = user.profile?.bio;
  const currentDateOfBirth = user.profile?.dateOfBirth;

  // Submit full profile edit (Handle, Name, Bio, Date of Birth)
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedName = displayName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setErrorMessage(t.validation.displayNameMinLength);
      return;
    }

    const cleanedHandle = handle.trim().toLowerCase().replace(/^@/, '');
    if (cleanedHandle && cleanedHandle.length < 3) {
      setErrorMessage(t.validation.userHandleMinLength);
      return;
    }
    if (cleanedHandle && !/^[a-z0-9_]+$/.test(cleanedHandle)) {
      setErrorMessage(t.validation.userHandleInvalid);
      return;
    }

    try {
      await updateProfileMutation.mutateAsync({
        displayName: trimmedName,
        handle: cleanedHandle || null,
        bio: bio.trim() || null,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth).toISOString() : null,
      });
      setSuccessMessage(t.auth.profileUpdatedSuccess);
      setTimeout(() => {
        setSuccessMessage(null);
        setMode('view');
      }, 700);
    } catch (err: any) {
      setErrorMessage(err?.message || t.common.unknownError);
    }
  };

  // Upload & save cropped avatar directly
  const handleConfirmAvatarCrop = async (croppedFile: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const uploadRes = await uploadMedia({
        folder: 'avatars',
        file: croppedFile,
        fileName: croppedFile.name,
      });

      await updateProfileMutation.mutateAsync({
        avatarUrl: uploadRes.publicUrl,
      });

      clearPendingCrop();
      setSuccessMessage(t.auth.avatarUpdatedSuccess);
      setTimeout(() => {
        setSuccessMessage(null);
      }, 2000);
    } catch (err: any) {
      setErrorMessage(err?.message || t.common.unknownError);
    }
  };

  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
      onClick={(e) => e.target === e.currentTarget && handleClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl glass-sheet p-6 shadow-2xl transition-all"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-circle-hairline dark:border-circle-dark-hairline">
          <div className="flex items-center gap-2.5">
            {(mode !== 'view' || pendingCrop) && (
              <button
                type="button"
                onClick={() => {
                  if (pendingCrop) {
                    clearPendingCrop();
                  } else {
                    setMode('view');
                  }
                  setErrorMessage(null);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-circle-canvas dark:bg-circle-dark-elevated text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors"
                title={t.common.cancel}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text">
              {pendingCrop ? t.auth.cropAvatarTitle : mode === 'edit' ? t.auth.editProfile : t.auth.profile}
            </h3>
          </div>
          {mode === 'view' && !pendingCrop && (
            <button
              type="button"
              onClick={handleClose}
              aria-label={t.common.close}
              title={t.common.close}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-circle-canvas dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash hover:text-circle-charcoal dark:hover:text-circle-dark-text dark:hover:bg-circle-dark-wash transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Success / Error Notification */}
        {successMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-circle-success/30 bg-circle-success/10 px-3.5 py-2 text-xs font-semibold text-circle-success dark:text-circle-dark-success animate-fadeIn">
            <Check className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-circle-coral/30 bg-circle-coral/10 px-3.5 py-2 text-xs font-semibold text-circle-coral dark:text-circle-dark-danger animate-fadeIn">
            <X className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <input
          ref={avatarFileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleAvatarFileUpload}
        />

        {/* CROP AVATAR VIEW */}
        {pendingCrop ? (
          <div className="mt-5 animate-fadeIn">
            <SquareImageCropper
              src={pendingCrop.url}
              fileName={pendingCrop.file.name}
              cropShape="circle"
              onCancel={clearPendingCrop}
              onConfirm={handleConfirmAvatarCrop}
            />
          </div>
        ) : mode === 'view' && (
          <div className="mt-5 flex flex-col items-center text-center animate-fadeIn">
            {/* Avatar kèm nút Máy ảnh Camera để đổi avatar trực tiếp */}
            <div className="relative group">
              <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                onClick={() => {
                  if (currentAvatarUrl) setPreviewAvatarOpen(true);
                  else avatarFileInputRef.current?.click();
                }}
                className="cursor-pointer relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-circle-primary/40 shadow-sm overflow-hidden transition-transform hover:scale-105"
                title={currentAvatarUrl ? t.auth.previewAvatar : t.auth.changeAvatar}
              >
                <Avatar name={currentDisplayName} src={currentAvatarUrl} size={96} variant="user" className="h-full w-full" />
              </div>

              {/* Nút Máy ảnh Camera ở góc avatar */}
              <button
                type="button"
                onClick={() => avatarFileInputRef.current?.click()}
                className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-circle-charcoal dark:bg-circle-primary text-white dark:text-circle-charcoal shadow-sm hover:scale-110 transition-transform"
                title={t.auth.changeAvatar}
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Tên hiển thị */}
            <h4 className="mt-3.5 text-lg font-bold text-circle-charcoal dark:text-circle-dark-text tracking-tight">
              {currentDisplayName}
            </h4>

            {/* Handle nếu có */}
            {currentHandle && (
              <div className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-circle-canvas dark:bg-circle-dark-elevated px-2.5 py-0.5 text-xs font-mono font-medium text-circle-sage dark:text-circle-primary border border-circle-hairline dark:border-circle-dark-hairline">
                <AtSign className="h-3 w-3" />
                <span>{currentHandle}</span>
              </div>
            )}

            {/* Tiểu sử */}
            <p className="mt-2 max-w-sm text-xs text-circle-slate dark:text-circle-dark-muted leading-relaxed">
              {currentBio || t.auth.noBio}
            </p>

            {/* Ngày sinh */}
            {currentDateOfBirth && (
              <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-circle-slate dark:text-circle-dark-muted bg-circle-canvas dark:bg-circle-dark-canvas px-3 py-1 rounded-lg border border-circle-hairline dark:border-circle-dark-hairline">
                <Calendar className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary" />
                <span>
                  {t.auth.dateOfBirth}: {formatDate(currentDateOfBirth, locale)}
                </span>
              </div>
            )}

            {/* Nút Chỉnh sửa hồ sơ (Apple Style) */}
            <div className="mt-5 flex w-full items-center justify-center pt-4 border-t border-circle-hairline dark:border-circle-dark-hairline">
              <button
                type="button"
                onClick={() => setMode('edit')}
                className="flex items-center justify-center gap-2 w-full rounded-lg bg-circle-charcoal dark:bg-circle-primary py-2.5 text-xs font-bold text-white dark:text-circle-charcoal hover:opacity-90 transition-opacity shadow-xs"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{t.auth.editProfile}</span>
              </button>
            </div>
          </div>
        )}

        {/* MODE 3: CHẾ ĐỘ CHỈNH SỬA THÔNG TIN */}
        {!pendingCrop && mode === 'edit' && (
          <form onSubmit={handleEditSubmit} className="mt-5 space-y-3.5 animate-fadeIn">
            {/* Mã định danh / Nickname */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {t.auth.handle}
                </label>
                <span className="text-[10px] text-circle-slate dark:text-circle-dark-muted font-mono">
                  @{handle.trim().toLowerCase().replace(/^@/, '') || 'nickname'}
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-circle-slate dark:text-circle-dark-muted">
                  @
                </span>
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder={t.auth.handlePlaceholder}
                  maxLength={30}
                  className="w-full rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas pl-8 pr-4 py-2 text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:border-circle-sage focus:outline-none transition-all font-mono"
                />
              </div>
            </div>
            {/* Tên hiển thị */}
            <div>
              <label className="block text-xs font-bold text-circle-charcoal dark:text-circle-dark-text mb-1">
                {t.auth.displayName} <span className="text-circle-coral dark:text-circle-dark-danger">*</span>
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t.auth.displayNamePlaceholder}
                maxLength={50}
                className="w-full rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-3.5 py-2 text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:border-circle-sage focus:outline-none transition-all font-medium"
              />
            </div>

            {/* Tiểu sử */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {t.auth.bio}
                </label>
                <span className="text-[11px] font-medium text-circle-slate dark:text-circle-dark-muted">
                  {bio.length}/300
                </span>
              </div>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={t.auth.bioPlaceholder}
                maxLength={300}
                rows={3}
                className="w-full rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-3.5 py-2 text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:border-circle-sage focus:outline-none transition-all font-medium resize-none"
              />
            </div>

            {/* Ngày sinh */}
            <div>
              <label className="block text-xs font-bold text-circle-charcoal dark:text-circle-dark-text mb-1">
                {t.auth.dateOfBirth}
              </label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="w-full rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-3.5 py-2 text-sm text-circle-charcoal dark:text-circle-dark-text focus:border-circle-sage focus:outline-none transition-all font-medium [color-scheme:light] dark:[color-scheme:dark]"
              />
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline">
              <button
                type="button"
                onClick={() => {
                  setMode('view');
                  setErrorMessage(null);
                }}
                className="rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-4 py-2 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-hairline/50 transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={updateProfileMutation.isPending}
                className="flex items-center gap-2 rounded-lg bg-circle-charcoal dark:bg-circle-primary px-5 py-2 text-xs font-bold text-white dark:text-circle-charcoal hover:opacity-90 transition-opacity shadow-xs disabled:opacity-50"
              >
                {updateProfileMutation.isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{t.auth.savingProfile}</span>
                  </>
                ) : (
                  <span>{t.auth.saveProfile}</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
      {previewAvatarOpen && currentAvatarUrl && (
        <MediaPreviewModal
          isOpen={previewAvatarOpen}
          url={currentAvatarUrl}
          fileName={`${currentDisplayName || 'avatar'}.jpg`}
          mediaKind="image"
          senderName={currentDisplayName}
          senderAvatar={currentAvatarUrl}
          sentAt={user.profile?.updatedAt}
          onClose={() => {
            setPreviewAvatarOpen(false);
            setPreviewMenuOpen(false);
          }}
          afterDownloadActions={
            <div ref={previewMenuRef} className="relative">
              <button
                type="button"
                aria-label={t.collab.moreOptions}
                aria-expanded={previewMenuOpen}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => setPreviewMenuOpen((prev) => !prev)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-md transition-colors cursor-pointer"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
              {previewMenuOpen && (
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline dark:border-circle-dark-hairline shadow-2xl backdrop-blur-2xl py-1.5 z-40 flex flex-col text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text animate-in fade-in zoom-in-95 duration-150"
                >
                  <button
                    type="button"
                    disabled={updateProfileMutation.isPending}
                    onClick={async () => {
                      try {
                        await updateProfileMutation.mutateAsync({ avatarUrl: null });
                        setPreviewMenuOpen(false);
                        setPreviewAvatarOpen(false);
                        setSuccessMessage(t.auth.avatarRemovedSuccess);
                        setTimeout(() => {
                          setSuccessMessage(null);
                        }, 2000);
                      } catch (err: any) {
                        setPreviewMenuOpen(false);
                        setPreviewAvatarOpen(false);
                        setErrorMessage(err?.message || t.common.unknownError);
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 text-circle-danger dark:text-circle-dark-danger text-left transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4 text-circle-danger shrink-0" />
                    <span>{t.auth.removeAvatar}</span>
                  </button>
                </div>
              )}
            </div>
          }
        />
      )}
    </div>
  );
};
