import { useEffect, useRef, useState } from 'react';
import { Download, Flag, MoreHorizontal, Trash2 } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { downloadDualMomentImage } from '@/lib/download-dual-moment-image';
import { downloadFileToDevice } from '@/components/ui/MediaPreviewModal';
import { isMomentVideoUrl } from '@circle/shared';

interface MomentActionsMenuProps {
  momentId: string;
  mainUrl: string;
  pipUrl?: string | null;
  corner: number;
  caption?: string | null;
  isVideo: boolean;
  onRemove?: () => void;
  onReport?: () => void;
  onSaveError: () => void;
}

export function MomentActionsMenu({
  momentId, mainUrl, pipUrl, corner, caption, isVideo, onRemove, onReport, onSaveError,
}: MomentActionsMenuProps) {
  const t = useLanguageStore((state) => state.t);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const dismissWithEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', dismissOutside);
    window.addEventListener('keydown', dismissWithEscape, true);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      window.removeEventListener('keydown', dismissWithEscape, true);
    };
  }, [open]);

  const save = async () => {
    setOpen(false);
    setSaving(true);
    try {
      if (!isVideo && pipUrl && !isMomentVideoUrl(pipUrl)) {
        await downloadDualMomentImage(mainUrl, pipUrl, corner, caption, momentId);
      } else {
        const extension = new URL(mainUrl, window.location.href).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1];
        await downloadFileToDevice(mainUrl, `moment-${momentId}.${extension ?? (isVideo ? 'webm' : 'jpg')}`);
      }
    } catch {
      onSaveError();
    } finally {
      setSaving(false);
    }
  };

  const actionClass = 'flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium hover:bg-circle-wash focus-visible:outline-circle-primary dark:hover:bg-circle-dark-wash';
  return (
    <div ref={root} className="relative">
      <button
        ref={toggle}
        type="button"
        aria-label={t.chat.moreActions}
        aria-expanded={open}
        title={t.chat.moreActions}
        onClick={() => setOpen((value) => !value)}
        className="grid h-10 w-10 place-items-center rounded-full bg-circle-canvas text-circle-charcoal hover:bg-circle-wash dark:bg-circle-dark-surface dark:text-circle-dark-text dark:hover:bg-circle-dark-wash"
      >
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-1 w-max min-w-40 rounded-xl border border-circle-hairline bg-white p-1 text-circle-charcoal shadow-lg dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-text">
          {mainUrl && <button type="button" className={actionClass} disabled={saving} onClick={save}>
            <Download className="h-4 w-4" aria-hidden="true" />{t.common.save}
          </button>}
          {onRemove && <button type="button" className={actionClass + ' text-circle-coral'} onClick={() => { setOpen(false); onRemove(); }}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />{t.common.delete}
          </button>}
          {onReport && <button type="button" className={actionClass} onClick={() => { setOpen(false); onReport(); }}>
            <Flag className="h-4 w-4" aria-hidden="true" />{t.moderation.report}
          </button>}
        </div>
      )}
    </div>
  );
}
