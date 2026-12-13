-- SARANJOM 2.0: customer, cleaner and admin cabinets.
-- Additive only: new columns (with defaults) and new tables. Nothing existing is dropped, renamed or rewritten,
-- so the previous API keeps working while this is applied.
-- Rollback: drop the new tables and columns; no older data depends on them.

-- ---------- catalog: picture and task list ----------
alter table public.services
  add column image_key text check (image_key ~ '^[A-Za-z]{2,40}$'),
  add column checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array');

update public.services s set checklist = v.tasks::jsonb
from (values
  ('standard', '[{"uz":"Chang artish","ru":"Протереть пыль"},{"uz":"Pollarni yuvish","ru":"Помыть полы"},{"uz":"Oshxona yuzalari","ru":"Кухонные поверхности"},{"uz":"Hammom va hojatxona","ru":"Ванная и туалет"},{"uz":"Axlatni chiqarish","ru":"Вынести мусор"}]'),
  ('deep', '[{"uz":"Chang artish va pol yuvish","ru":"Пыль и мытьё полов"},{"uz":"Plintus va burchaklar","ru":"Плинтусы и углы"},{"uz":"Mebel orqasi va osti","ru":"За мебелью и под ней"},{"uz":"Yog‘ va ohak dog‘larini ketkazish","ru":"Удалить жир и налёт"},{"uz":"Eshik va tutqichlar","ru":"Двери и ручки"},{"uz":"Axlatni chiqarish","ru":"Вынести мусор"}]'),
  ('after-renovation', '[{"uz":"Qurilish changini yig‘ish","ru":"Убрать строительную пыль"},{"uz":"Bo‘yoq va sement izlari","ru":"Следы краски и цемента"},{"uz":"Deraza romlari","ru":"Оконные рамы"},{"uz":"Pollarni yuvish","ru":"Помыть полы"},{"uz":"Qurilish axlatini yig‘ish","ru":"Собрать строительный мусор"}]'),
  ('move-in-out', '[{"uz":"Shkaf ichlari","ru":"Внутри шкафов"},{"uz":"Oshxona va jihozlar","ru":"Кухня и техника"},{"uz":"Hammom va hojatxona","ru":"Ванная и туалет"},{"uz":"Pollarni yuvish","ru":"Помыть полы"},{"uz":"Axlatni chiqarish","ru":"Вынести мусор"}]'),
  ('office', '[{"uz":"Ish stollari","ru":"Рабочие столы"},{"uz":"Umumiy zonalar","ru":"Общие зоны"},{"uz":"Pollarni yuvish","ru":"Помыть полы"},{"uz":"Sanitar xonalar","ru":"Санузлы"},{"uz":"Axlatni chiqarish","ru":"Вынести мусор"}]')
) as v(slug, tasks)
where s.slug = v.slug and s.checklist = '[]'::jsonb;

-- ---------- bookings: task list, report, customer sign-off ----------
alter table public.bookings
  add column checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  add column completion_report text check (char_length(completion_report) <= 1000),
  add column confirmed_at timestamptz,
  add constraint bookings_confirm_after_completion check (confirmed_at is null or status = 'completed');

-- ---------- customer ----------
create table public.favorite_services (
  user_id uuid not null references public.profiles (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, service_id)
);

-- ---------- cleaner ----------
-- No rows means the cleaner takes every service.
create table public.cleaner_services (
  cleaner_id uuid not null references public.cleaner_profiles (user_id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  primary key (cleaner_id, service_id)
);

alter table public.cleaner_profiles add column show_publicly boolean not null default false;

create type public.document_kind as enum ('identity', 'certificate', 'other');
create type public.document_status as enum ('pending', 'approved', 'rejected');

create table public.cleaner_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.document_kind not null,
  storage_path text not null unique,
  sha256 text not null,
  size_bytes int not null check (size_bytes > 0),
  mime text not null,
  status public.document_status not null default 'pending',
  note text check (char_length(note) <= 500),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, sha256)
);
create index cleaner_documents_user_idx on public.cleaner_documents (user_id, created_at desc);
create index cleaner_documents_pending_idx on public.cleaner_documents (created_at) where status = 'pending';

-- ---------- reviews: consent to publish, chosen by an admin ----------
alter table public.reviews
  add column publish_consent boolean not null default false,
  add column is_featured boolean not null default false,
  add constraint reviews_featured_needs_consent check (not is_featured or (publish_consent and not is_hidden));

-- ---------- chat: how far each person has read ----------
create table public.message_reads (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_id bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (booking_id, user_id)
);

-- ---------- support ----------
alter table public.contact_messages
  add column handled_by uuid references public.profiles (id) on delete set null,
  add column handled_at timestamptz;

-- ---------- access ----------
-- Only the API touches the new tables: RLS on, no policy and no grant for browser roles.
do $$
declare t text;
begin
  foreach t in array array['favorite_services', 'cleaner_services', 'cleaner_documents', 'message_reads'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Identity documents are private; like booking photos, only the API can read or write them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cleaner-documents', 'cleaner-documents', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ---------- realtime ----------
-- Lets the browser hear about its own new notifications; the RLS policy still decides what it may see.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
