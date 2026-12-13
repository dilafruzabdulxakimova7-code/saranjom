'use client';
import { type Role, ROLES } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { useAdminAction, useAdminList } from './use-admin';

interface User { id: string; email: string; fullName: string; phone: string | null; role: Role; isBlocked: boolean }
interface Change { user: User; body: { role?: Role; isBlocked?: boolean }; question: string; action: string }

export function Users() {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const roles = useTranslations('roles');
  const { userId } = useAuth();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [change, setChange] = useState<Change | null>(null);
  const params = new URLSearchParams({ page: String(page), ...(role && { role }), ...(q.trim() && { q: q.trim() }) });
  const query = useAdminList<User[]>('admin-users', `/admin/users?${params}`);
  const save = useAdminAction<Change>('admin-users', (c) => api(`/admin/users/${c.user.id}`, { method: 'PATCH', body: c.body }));

  return (
    <>
      <PageHeader title={t('users')} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <TextField label={t('searchUsers')} type="search" value={q} maxLength={100} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <SelectField label={t('role')} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">{common('all')}</option>
          {ROLES.map((r) => <option key={r} value={r}>{roles(r)}</option>)}
        </SelectField>
      </div>
      <ErrorAlert error={save.error} />
      <Query query={query}>
        {(users) =>
          users.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="space-y-3">
              {users.map((u) => (
                <li key={u.id} className="card flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold">{u.fullName || '—'} {u.isBlocked && <span className="chip bg-red-50 text-danger">{t('blocked')}</span>}</p>
                    <p className="break-all text-sm text-muted">{u.email}{u.phone && ` · ${u.phone}`}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select className="input !w-auto" aria-label={`${t('role')}: ${u.email}`} value={u.role} disabled={u.id === userId}
                      onChange={(e) => { const next = e.target.value as Role; setChange({ user: u, body: { role: next }, question: t('confirmRole', { name: u.fullName || u.email, role: roles(next) }), action: t('approve') }); }}>
                      {ROLES.map((r) => <option key={r} value={r}>{roles(r)}</option>)}
                    </select>
                    <Button variant={u.isBlocked ? 'outline' : 'danger'} disabled={u.id === userId}
                      onClick={() => setChange({ user: u, body: { isBlocked: !u.isBlocked }, question: u.isBlocked ? `${t('unblock')}: ${u.email}` : t('confirmBlock', { name: u.fullName || u.email }), action: u.isBlocked ? t('unblock') : t('block') })}>
                      {u.isBlocked ? t('unblock') : t('block')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <div className="mt-4 flex justify-between">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{common('prev')}</Button>
        <Button variant="outline" disabled={(query.data?.length ?? 0) < 20} onClick={() => setPage(page + 1)}>{common('nextPage')}</Button>
      </div>
      <Dialog open={!!change} onClose={() => setChange(null)} title={t('users')}>
        <p className="mb-4">{change?.question}</p>
        <div className="flex gap-2">
          <Button variant={change?.body.isBlocked ? 'danger' : 'primary'} onClick={() => { save.mutate(change!); setChange(null); }}>{change?.action}</Button>
          <Button variant="outline" onClick={() => setChange(null)}>{common('cancel')}</Button>
        </div>
      </Dialog>
    </>
  );
}
