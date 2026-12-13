'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useId, useRef } from 'react';

/** A panel that rises from the bottom on phones. Native <dialog>: focus trap and Escape for free. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const t = useTranslations('shell');
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-panel bg-cream p-0 text-ink backdrop:bg-emerald-950/45"
    >
      {open && (
        <div className="safe-bottom animate-pop">
          <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-line bg-cream px-4 py-3">
            <h2 id={titleId} className="text-base">{title}</h2>
            <button type="button" onClick={onClose} className="btn btn-ghost btn-icon" aria-label={t('closeMenu')}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="p-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
