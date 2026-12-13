'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cleanerApplicationSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useAuth } from '@/features/auth/auth-provider';
import { DocumentsPanel } from '@/features/documents/documents-panel';
import { api } from '@/lib/api';
import { AreaPicker } from './area-picker';

interface Mine { application: { status: 'pending' | 'approved' | 'rejected'; rejectReason: string | null } | null }

export function ApplicationPage() {
  const t = useTranslations('apply');
  const account = useTranslations('account');
  const nav = useTranslations('nav');
  const staff = useTranslations('staff');
  const errors = useTranslations('errors');
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['application'], queryFn: () => api<Mine>('/cleaner-application') });
  const [areaIds, setAreaIds] = useState<string[]>([]);
  const [invalid, setInvalid] = useState<string[]>([]);
  const send = useMutation({
    mutationFn: (body: unknown) => api('/cleaner-application', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['application'] }),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const body = { ...raw, experienceYears: Number(raw.experienceYears || 0), areaIds };
    const parsed = cleanerApplicationSchema.safeParse(body);
    setInvalid(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])));
    if (parsed.success) send.mutate(body);
  };
  const error = (field: string) => (invalid.includes(field) ? errors('validation') : null);

  if (profile && profile.role !== 'customer') {
    return (
      <>
        <PageHeader title={t('title')} />
        <Alert tone="success">{t('approved')}</Alert>
        {profile.role === 'cleaner' && <Link href="/cleaner" className="btn btn-primary mt-4">{nav('cleanerPanel')}</Link>}
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <Query query={query} rows={1}>
        {({ application }) =>
          application?.status === 'pending' ? (
            <div className="space-y-4">
              <Alert tone="info">{t('pending')}</Alert>
              <p className="text-muted">{staff('documentsLead')}</p>
              <DocumentsPanel />
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="card space-y-4">
              {application?.status === 'rejected' && (
                <Alert>{t('rejected')} {application.rejectReason && t('reason', { reason: application.rejectReason })}</Alert>
              )}
              <TextField label={account('fullName')} name="fullName" defaultValue={profile?.full_name} error={error('fullName')} />
              <TextField label={account('phone')} name="phone" type="tel" defaultValue={profile?.phone ?? ''} placeholder="+998 90 123 45 67" error={error('phone')} />
              <TextField label={t('experience')} name="experienceYears" type="number" inputMode="numeric" min={0} max={60} defaultValue={0} error={error('experienceYears')} />
              <TextArea label={t('about')} name="about" maxLength={1000} error={error('about')} />
              <AreaPicker legend={t('areas')} value={areaIds} onChange={setAreaIds} />
              {invalid.includes('areaIds') && <Alert>{errors('validation')}</Alert>}
              <ErrorAlert error={send.error} />
              <Button type="submit" busy={send.isPending}>{t('submit')}</Button>
            </form>
          )
        }
      </Query>
    </>
  );
}
