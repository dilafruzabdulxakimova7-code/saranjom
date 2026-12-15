'use client';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from 'react';

type Tone = 'success' | 'error';
interface Toast { id: number; tone: Tone; text: string }

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => undefined);

/** Short confirmation of something the user just did. Errors that need a decision stay inline instead. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('common');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (text: string, tone: Tone = 'success') => {
      const id = ++next.current;
      setToasts((all) => [...all.slice(-2), { id, tone, text }]);
      setTimeout(() => dismiss(id), tone === 'error' ? 7000 : 4000);
    },
    [dismiss],
  );
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-3 lg:bottom-6 lg:left-auto lg:right-6 lg:items-end">
        {toasts.map((toast) => (
          <div key={toast.id} className="animate-pop pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl bg-emerald-950 py-3 pl-4 pr-2 text-sm font-semibold text-white shadow-float">
            {toast.tone === 'success' ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-mint-300" aria-hidden /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-gold-400" aria-hidden />}
            <p className="min-w-0 flex-1">{toast.text}</p>
            <button type="button" onClick={() => dismiss(toast.id)} className="-my-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label={t('close')}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
