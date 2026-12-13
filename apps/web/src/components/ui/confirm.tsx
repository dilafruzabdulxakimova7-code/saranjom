'use client';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from './button';
import { Dialog } from './dialog';

/** Asks before an action that cannot be undone, or that someone else will see. */
export function Confirm({ open, onClose, onConfirm, title, text, action, danger, busy, children }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; text?: string; action: string; danger?: boolean; busy?: boolean; children?: ReactNode;
}) {
  const t = useTranslations('common');
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {text && <p className="mb-4 text-muted">{text}</p>}
      {children}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onClose}>{t('cancel')}</Button>
        <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{action}</Button>
      </div>
    </Dialog>
  );
}
