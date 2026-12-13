-- SARANJOM core schema.
-- Security model: the NestJS API is the only writer. Browser roles (anon, authenticated)
-- get SELECT on a few tables, restricted by RLS. No INSERT/UPDATE/DELETE is granted to them.

create extension if not exists btree_gist with schema extensions;

create type public.user_role as enum ('customer', 'cleaner', 'admin');
create type public.booking_status as enum ('pending', 'accepted', 'in_progress', 'completed', 'cancelled');
create type public.application_status as enum ('pending', 'approved', 'rejected');
create type public.complaint_status as enum ('open', 'in_review', 'resolved', 'rejected');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded', 'cancelled');
create type public.payment_method as enum ('cash', 'test_card');
create type public.photo_kind as enum ('before', 'after');

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- users ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  phone text check (phone is null or phone ~ '^\+?[0-9]{9,15}$'),
  role public.user_role not null default 'customer',
  is_blocked boolean not null default false,
  locale text not null default 'uz' check (locale in ('uz', 'ru')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- The role is never taken from sign-up metadata: every new account is a customer.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, locale)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100),
    case when new.raw_user_meta_data ->> 'locale' = 'ru' then 'ru' else 'uz' end
  )
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- catalog ----------
create table public.areas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name_uz text not null,
  name_ru text not null,
  surcharge bigint not null default 0 check (surcharge >= 0),
  is_active boolean not null default true,
  sort int not null default 0
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name_uz text not null,
  name_ru text not null,
  description_uz text not null default '',
  description_ru text not null default '',
  base_price bigint not null check (base_price >= 0),
  price_per_room bigint not null default 0 check (price_per_room >= 0),
  price_per_bathroom bigint not null default 0 check (price_per_bathroom >= 0),
  base_minutes int not null check (base_minutes between 30 and 720),
  minutes_per_room int not null default 0 check (minutes_per_room between 0 and 240),
  minutes_per_bathroom int not null default 0 check (minutes_per_bathroom between 0 and 240),
  is_active boolean not null default true,
  sort int not null default 0
);

create table public.service_extras (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name_uz text not null,
  name_ru text not null,
  price bigint not null check (price >= 0),
  minutes int not null default 0 check (minutes between 0 and 480),
  is_active boolean not null default true,
  sort int not null default 0
);

create table public.system_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  area_id uuid not null references public.areas (id),
  street text not null check (char_length(street) between 3 and 200),
  apartment text check (char_length(apartment) <= 40),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index addresses_user_idx on public.addresses (user_id) where deleted_at is null;

-- ---------- cleaners ----------
create table public.cleaner_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  bio text not null default '' check (char_length(bio) <= 1000),
  experience_years int not null default 0 check (experience_years between 0 and 60),
  is_available boolean not null default true,
  rating_avg numeric(3, 2) not null default 0,
  rating_count int not null default 0,
  approved_at timestamptz not null default now()
);

create table public.cleaner_areas (
  cleaner_id uuid not null references public.cleaner_profiles (user_id) on delete cascade,
  area_id uuid not null references public.areas (id) on delete cascade,
  primary key (cleaner_id, area_id)
);

create table public.cleaner_schedule (
  cleaner_id uuid not null references public.cleaner_profiles (user_id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  primary key (cleaner_id, weekday),
  check (end_time > start_time)
);

create table public.cleaner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 100),
  phone text not null check (phone ~ '^\+?[0-9]{9,15}$'),
  experience_years int not null check (experience_years between 0 and 60),
  about text not null check (char_length(about) between 10 and 1000),
  area_ids uuid[] not null check (cardinality(area_ids) between 1 and 20),
  status public.application_status not null default 'pending',
  reject_reason text check (char_length(reject_reason) <= 500),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index cleaner_applications_one_pending
  on public.cleaner_applications (user_id) where status = 'pending';

-- ---------- bookings ----------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  customer_id uuid not null references public.profiles (id),
  cleaner_id uuid references public.cleaner_profiles (user_id),
  service_id uuid not null references public.services (id),
  area_id uuid not null references public.areas (id),
  address_snapshot jsonb not null,
  rooms int not null check (rooms between 1 and 20),
  bathrooms int not null check (bathrooms between 0 and 10),
  extras jsonb not null default '[]',
  scheduled_at timestamptz not null,
  ends_at timestamptz not null,
  duration_minutes int not null check (duration_minutes > 0),
  price_total bigint not null check (price_total >= 0),
  price_breakdown jsonb not null,
  cleaner_earning bigint not null check (cleaner_earning >= 0),
  status public.booking_status not null default 'pending',
  payment_method public.payment_method not null default 'cash',
  note text check (char_length(note) <= 500),
  idempotency_key uuid not null,
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  cancel_reason text check (char_length(cancel_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > scheduled_at),
  check (status not in ('accepted', 'in_progress', 'completed') or cleaner_id is not null),
  unique (customer_id, idempotency_key),
  -- A cleaner can never hold two committed jobs that overlap in time.
  constraint bookings_no_overlap exclude using gist (
    cleaner_id with =,
    tstzrange(scheduled_at, ends_at) with &&
  ) where (status in ('accepted', 'in_progress'))
);
create index bookings_customer_idx on public.bookings (customer_id, scheduled_at desc);
create index bookings_cleaner_idx on public.bookings (cleaner_id, scheduled_at desc);
create index bookings_open_idx on public.bookings (area_id, scheduled_at) where status = 'pending';
create trigger bookings_updated before update on public.bookings
  for each row execute function public.set_updated_at();

create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null,
  note text,
  created_at timestamptz not null default now()
);
create index booking_events_booking_idx on public.booking_events (booking_id, created_at);

create table public.booking_photos (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  uploaded_by uuid not null references public.profiles (id),
  kind public.photo_kind not null,
  storage_path text not null unique,
  sha256 text not null,
  size_bytes int not null check (size_bytes > 0),
  mime text not null,
  created_at timestamptz not null default now(),
  unique (booking_id, kind, sha256)
);

create table public.messages (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text not null check (char_length(body) between 1 and 2000),
  client_message_id uuid not null,
  created_at timestamptz not null default now(),
  unique (sender_id, client_message_id)
);
create index messages_booking_idx on public.messages (booking_id, id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings (id) on delete cascade,
  customer_id uuid not null references public.profiles (id),
  cleaner_id uuid not null references public.cleaner_profiles (user_id),
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index reviews_cleaner_idx on public.reviews (cleaner_id);

create function public.refresh_cleaner_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target uuid := coalesce(new.cleaner_id, old.cleaner_id);
begin
  update public.cleaner_profiles set
    rating_avg = coalesce((select round(avg(rating), 2) from public.reviews where cleaner_id = target and not is_hidden), 0),
    rating_count = (select count(*) from public.reviews where cleaner_id = target and not is_hidden)
  where user_id = target;
  return null;
end $$;
create trigger reviews_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_cleaner_rating();

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  subject text not null check (char_length(subject) between 3 and 120),
  body text not null check (char_length(body) between 10 and 2000),
  status public.complaint_status not null default 'open',
  admin_response text check (char_length(admin_response) <= 2000),
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index complaints_one_open on public.complaints (booking_id, author_id)
  where status in ('open', 'in_review');
create trigger complaints_updated before update on public.complaints
  for each row execute function public.set_updated_at();

-- ---------- notifications ----------
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, id desc);

create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ---------- payments ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  provider text not null,
  amount bigint not null check (amount >= 0),
  status public.payment_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index payments_one_paid on public.payments (booking_id) where status = 'paid';
create unique index payments_one_pending on public.payments (booking_id, provider) where status = 'pending';
create trigger payments_updated before update on public.payments
  for each row execute function public.set_updated_at();

-- Webhook de-duplication.
create table public.payment_events (
  provider text not null,
  event_id text not null,
  payment_id uuid not null references public.payments (id) on delete cascade,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

-- ---------- support ----------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  contact text not null check (char_length(contact) between 5 and 120),
  message text not null check (char_length(message) between 10 and 2000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------- row level security ----------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','areas','services','service_extras','system_settings','addresses','cleaner_profiles',
    'cleaner_areas','cleaner_schedule','cleaner_applications','bookings','booking_events','booking_photos',
    'messages','reviews','complaints','notifications','push_subscriptions','payments','payment_events',
    'contact_messages','audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.refresh_cleaner_rating() from public, anon, authenticated;

grant select on public.areas, public.services, public.service_extras, public.system_settings to anon, authenticated;
create policy areas_public_read on public.areas for select to anon, authenticated using (is_active);
create policy services_public_read on public.services for select to anon, authenticated using (is_active);
create policy extras_public_read on public.service_extras for select to anon, authenticated using (is_active);
create policy settings_public_read on public.system_settings for select to anon, authenticated using (is_public);

grant select on public.profiles, public.addresses, public.bookings, public.messages, public.notifications to authenticated;
create policy profiles_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy addresses_own on public.addresses for select to authenticated using (user_id = (select auth.uid()));
create policy bookings_participant on public.bookings for select to authenticated
  using (customer_id = (select auth.uid()) or cleaner_id = (select auth.uid()));
create policy messages_participant on public.messages for select to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = messages.booking_id
      and (b.customer_id = (select auth.uid()) or b.cleaner_id = (select auth.uid()))
  ));
create policy notifications_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));

-- ---------- storage ----------
-- Private bucket with no storage.objects policies: only the API (secret key) can read or write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booking-photos', 'booking-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
