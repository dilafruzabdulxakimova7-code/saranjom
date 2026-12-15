'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { disablePush, enablePush, pushSupported } from './push';

export function PushToggle() {
  const t = useTranslations('notifications');
  const [enabled, setEnabled] = useState(false);
  const [denied, setDenied] = useState(false);
  const key = useQuery({ queryKey: ['push-key'], queryFn: () => api<{ publicKey: string | null }>('/notifications/push-key') }).data?.publicKey;
  useEffect(() => {
    if (!pushSupported()) return;
    navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => setEnabled(!!s)).catch(() => undefined);
  }, []);
  const toggle = useMutation({
    mutationFn: async () => {
      if (enabled) {
        await disablePush();
        setEnabled(false);
      } else {
        const ok = await enablePush(key!);
        setEnabled(ok);
        setDenied(!ok);
      }
    },
  });
  if (!key) return null; // push is not configured on the server
  if (!pushSupported()) return <p className="text-sm text-muted">{t('pushUnsupported')}</p>;
  return (
    <div className="space-y-2">
      <Button variant="outline" busy={toggle.isPending} onClick={() => toggle.mutate()}>{enabled ? t('disablePush') : t('enablePush')}</Button>
      {denied && <Alert tone="info">{t('pushDenied')}</Alert>}
      <ErrorAlert error={toggle.error} />
    </div>
  );
}
