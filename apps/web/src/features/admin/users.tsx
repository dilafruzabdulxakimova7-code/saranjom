'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Role, ROLES } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Pager } from '@/components/ui/pager';
import { Query } from '@/components/ui/query';
import { DataTable } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

export interface UserRow { id: string; email: string; fullName: string; phone: string | null; role: Role; isBlocked: boolean; createdAt: string; orderCount: number; spent: number; totalCount: number }
export interface UserChange { id: string; body: { role?: Role; isBlocked?: boolean }; question: string; action: string; danger: boolean }

/** Role changes and blocking: always confirmed, audited by the server. */
export function useUserChange(refresh: string[]) {
  const t = useTranslations('panel');
  const queryClient = useQueryClient();
  const toast = useToast();
  const [change, setChange] = useState<UserChange | null>(null);
  const save = useMutation({
    mutationFn: (c: UserChange) => api(`/admin/users/${c.id}`, { method: 'PATCH', body: c.body }),
    onSuccess: async () => {
      await Promise.all(refresh.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      setChange(null);
      toast(t('saved'));
    },
  });
  const dialog = (
    <Confirm open={change !== null} onClose={() => setChange(null)} title={change?.action ?? ''} text={change?.question} action={change?.action ?? ''}
      danger={change?.danger} busy={save.isPending} onConfirm={() => save.mutate(change!)}>
      <div className="mb-3"><ErrorAlert error={save.error} /></div>
    </Confirm>
  );
  const ask = (next: UserChange) => {
    save.reset();
    setChange(next);
  };
  return { ask, dialog };
}

export function useBlockChange() {
  const t = useTranslations('admin');
  return (u: { id: string; fullName: string; email: string; isBlocked: boolean }): UserChange => ({
    id: u.id,
    body: { isBlocked: !u.isBlocked },
    question: u.isBlocked ? `${t('unblock')}: ${u.email}` : t('confirmBlock', { name: u.fullName || u.email }),
    action: u.isBlocked ? t('unblock') : t('block'),
    danger: !u.isBlocked,
  });
}

/** `customers` shows their orders and spending; `all` is where roles are managed. */
function UserList({ mode }: { mode: 'customers' | 'all' }) {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const menu = useTranslations('menu');
  const common = useTranslations('common');
  const roles = useTranslations('roles');
  const { userId } = useAuth();
  const { money, date } = useFormat();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const customers = mode === 'customers';
  const params = new URLSearchParams({ page: String(page), ...(q.trim() && { q: q.trim() }) });
  if (customers || role) params.set('role', customers ? 'customer' : role);
  const query = useQuery({ queryKey: ['admin-users', params.toString()], queryFn: () => api<UserRow[]>(`/admin/users?${params}`), placeholderData: (previous) => previous });
  const { ask, dialog } = useUserChange(['admin-users']);
  const block = useBlockChange();
  const title = customers ? menu('customers') : panel('usersTitle');

  const person = (u: UserRow) => (
    <span className="block min-w-0">
      <span className="block font-bold">{u.fullName || '—'}{u.isBlocked && <span className="chip ml-2 bg-danger-50 text-danger">{t('blocked')}</span>}</span>
      <span className="block break-all text-xs font-normal text-muted">{u.email}{u.phone && ` · ${u.phone}`}</span>
    </span>
  );
  const blockButton = (u: UserRow) => (
    <Button variant={u.isBlocked ? 'outline' : 'danger'} disabled={u.id === userId} onClick={() => ask(block(u))}>{u.isBlocked ? t('unblock') : t('block')}</Button>
  );

  return (
    <>
      <PageHeader title={title} subtitle={panel(customers ? 'customersLead' : 'usersLead')} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <TextField label={t('searchUsers')} type="search" value={q} maxLength={100} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        {!customers && (
          <SelectField label={t('role')} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">{common('all')}</option>
            {ROLES.map((r) => <option key={r} value={r}>{roles(r)}</option>)}
          </SelectField>
        )}
      </div>
      <Query query={query}>
        {(users) =>
          users.length === 0 ? <EmptyState title={panel('noData')} /> : (
            <DataTable label={title} rows={users} rowKey={(u) => u.id} columns={customers ? [
              { header: panel('customer'), cell: person },
              { header: panel('orderCount'), cell: (u) => u.orderCount ? <Link href={`/admin/bookings?userId=${u.id}`} className="inline-flex min-h-10 min-w-10 items-center font-bold text-emerald-700 underline" aria-label={`${panel('viewOrders')}: ${u.email}`}>{u.orderCount}</Link> : 0 },
              { header: panel('spent'), cell: (u) => <span className="whitespace-nowrap tabular-nums">{money(u.spent)}</span> },
              { header: panel('joined'), cell: (u) => date(u.createdAt) },
              { header: panel('actions'), cell: blockButton, align: 'right' },
            ] : [
              { header: panel('name'), cell: person },
              { header: t('role'), cell: (u) => (
                <select className="input !w-auto" aria-label={`${t('role')}: ${u.email}`} value={u.role} disabled={u.id === userId}
                  onChange={(e) => {
                    const next = e.target.value as Role;
                    ask({ id: u.id, body: { role: next }, question: t('confirmRole', { name: u.fullName || u.email, role: roles(next) }), action: t('approve'), danger: next === 'admin' });
                  }}>
                  {ROLES.map((r) => <option key={r} value={r}>{roles(r)}</option>)}
                </select>
              ) },
              { header: panel('joined'), cell: (u) => date(u.createdAt) },
              { header: panel('actions'), cell: blockButton, align: 'right' },
            ]} />
          )
        }
      </Query>
      <Pager page={page} total={query.data?.[0]?.totalCount ?? 0} onPage={setPage} />
      {dialog}
    </>
  );
}

export const Users = () => <UserList mode="all" />;
export const Customers = () => <UserList mode="customers" />;
