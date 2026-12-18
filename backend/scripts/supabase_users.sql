-- SARANJOM: foydalanuvchilar ro'yxati (faqat ko'rish uchun nusxa). Supabase > SQL Editor'da BIR MARTA ishga tushiring.
-- Asosiy baza SQLite'da; parol xeshlari bu yerga YOZILMAYDI.
create table if not exists public.users_view (
  id            bigint primary key,
  full_name     text,
  email         text,
  phone         text,
  phone_norm    text,
  role          text,
  lang          text,
  is_active     boolean,
  email_verified boolean,
  is_demo       boolean,
  created_at    timestamptz,
  deleted_at    timestamptz
);
-- Ommaviy kirishni yopamiz: faqat service_role (backend) yoza oladi
alter table public.users_view enable row level security;
revoke all on public.users_view from anon, authenticated;
-- Yangi Supabase loyihalarida jadvalga API huquqi o`z-o`zidan berilmaydi: backend (service_role) uchun aniq beramiz
grant all on public.users_view to service_role;
