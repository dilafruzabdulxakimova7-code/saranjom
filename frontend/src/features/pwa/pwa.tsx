'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<unknown>;
}

const DISMISSED = 'saranjom.install-dismissed';

/** Registers the service worker and offers installation when the browser allows it. */
export function Pwa() {
  const t = useTranslations('pwa');
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      if (!localStorage.getItem(DISMISSED)) setPrompt(event as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!prompt) return null;
  const close = () => {
    localStorage.setItem(DISMISSED, '1');
    setPrompt(null);
  };
  return (
    <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md flex-wrap items-center gap-2 rounded-card border border-line bg-white p-3 shadow-card">
      <p className="min-w-0 flex-1 text-sm font-semibold">{t('installText')}</p>
      <button type="button" className="btn btn-ghost" onClick={close}>{t('later')}</button>
      <button type="button" className="btn btn-primary" onClick={() => void prompt.prompt().then(close)}>{t('install')}</button>
    </div>
  );
}
