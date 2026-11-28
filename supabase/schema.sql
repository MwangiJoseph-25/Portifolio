-- ==========================================================================
-- schema.sql — guestbook + visitors' notebook for "my little corner".
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to re-run (it drops and recreates policies/triggers).
--
-- Security model
--   • Visitors (anon key) can INSERT a new entry and READ approved entries.
--   • Every new entry is forced to status = 'pending' by a trigger, whatever
--     the browser sends. Lengths are enforced by CHECK constraints.
--   • A trigger rate-limits posting per visitor (salted hash of the IP; the IP
--     itself is never stored) and caps total posts per hour.
--   • Only users listed in public.admins can see pending entries, approve,
--     reject or delete. Policies use public.is_admin().
--   • The service_role key is never needed by the website. Don't put it in
--     the frontend.
-- ==========================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- private schema (not exposed through the API) ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  key   text primary key,
  value text not null
);
insert into private.settings (key, value)
values ('ip_salt', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

-- ---------- admins ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- guestbook ----------
create table if not exists public.guestbook_entries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  message     text not null check (char_length(btrim(message)) between 2 and 500),
  sticker     text check (sticker in ('star', 'heart', 'flower', 'smile', 'sparkle', 'coffee')),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  client_hash text
);
create index if not exists guestbook_status_created_idx on public.guestbook_entries (status, created_at desc);
create index if not exists guestbook_client_idx on public.guestbook_entries (client_hash, created_at desc);

-- ---------- visitors' notebook ----------
create table if not exists public.notebook_entries (
  id          uuid primary key default gen_random_uuid(),
  name        text check (name is null or char_length(btrim(name)) between 1 and 40),
  category    text not null check (category in ('thoughts', 'ideas', 'recommendations', 'learning', 'discoveries', 'advice')),
  content     text not null check (char_length(btrim(content)) between 3 and 280),
  link        text check (link is null or (char_length(link) <= 300 and link ~* '^https?://[^\s<>"]+$')),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  client_hash text
);
create index if not exists notebook_status_created_idx on public.notebook_entries (status, created_at desc);
create index if not exists notebook_category_idx on public.notebook_entries (category, status, created_at desc);
create index if not exists notebook_client_idx on public.notebook_entries (client_hash, created_at desc);

-- ---------- insert guard: force pending, hash visitor, rate limit ----------
create or replace function private.guard_public_insert()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  headers     json;
  visitor_ip  text;
  salt        text;
  per_visitor int;
  per_hour    int;
begin
  -- Admins adding entries by hand keep whatever status they choose.
  if public.is_admin() then
    return new;
  end if;

  new.id         := gen_random_uuid();
  new.status     := 'pending';
  new.created_at := now();

  begin
    headers := current_setting('request.headers', true)::json;
  exception when others then
    headers := null;
  end;
  visitor_ip := coalesce(
    nullif(btrim(split_part(headers ->> 'x-forwarded-for', ',', 1)), ''),
    headers ->> 'cf-connecting-ip',
    headers ->> 'x-real-ip',
    'unknown'
  );
  select value into salt from private.settings where key = 'ip_salt';
  new.client_hash := encode(digest(salt || ':' || visitor_ip, 'sha256'), 'hex');

  -- At most 3 posts per visitor per 10 minutes, per table.
  execute format(
    'select count(*) from public.%I where client_hash = $1 and created_at > now() - interval ''10 minutes''',
    tg_table_name
  ) into per_visitor using new.client_hash;
  if per_visitor >= 3 then
    raise exception 'rate_limited' using hint = 'Too many posts in a short time. Try again in a few minutes.';
  end if;

  -- At most 10 posts per visitor per day, per table.
  execute format(
    'select count(*) from public.%I where client_hash = $1 and created_at > now() - interval ''1 day''',
    tg_table_name
  ) into per_visitor using new.client_hash;
  if per_visitor >= 10 then
    raise exception 'rate_limited' using hint = 'Daily limit reached. Come back tomorrow!';
  end if;

  -- Flood protection: at most 60 new posts per hour across everyone.
  execute format(
    'select count(*) from public.%I where created_at > now() - interval ''1 hour''',
    tg_table_name
  ) into per_hour;
  if per_hour >= 60 then
    raise exception 'rate_limited' using hint = 'The book is very busy right now. Try again later.';
  end if;

  return new;
end;
$$;

drop trigger if exists guestbook_guard on public.guestbook_entries;
create trigger guestbook_guard
  before insert on public.guestbook_entries
  for each row execute function private.guard_public_insert();

drop trigger if exists notebook_guard on public.notebook_entries;
create trigger notebook_guard
  before insert on public.notebook_entries
  for each row execute function private.guard_public_insert();

-- ---------- privileges: column level ----------
-- Visitors may only read the public columns (never client_hash) and only
-- write the fields of the form.
revoke all on public.guestbook_entries from anon, authenticated;
revoke all on public.notebook_entries from anon, authenticated;

grant select (id, name, message, sticker, status, created_at) on public.guestbook_entries to anon;
grant insert (name, message, sticker) on public.guestbook_entries to anon;
grant select (id, name, category, content, link, status, created_at) on public.notebook_entries to anon;
grant insert (name, category, content, link) on public.notebook_entries to anon;

-- Signed-in users: rows are still filtered by the policies below, so a
-- non-admin account sees exactly what a visitor sees.
grant select, delete on public.guestbook_entries to authenticated;
grant insert (name, message, sticker), update (status) on public.guestbook_entries to authenticated;
grant select, delete on public.notebook_entries to authenticated;
grant insert (name, category, content, link), update (status) on public.notebook_entries to authenticated;

-- ---------- row level security ----------
alter table public.guestbook_entries enable row level security;
alter table public.notebook_entries  enable row level security;

do $$
declare t text;
begin
  foreach t in array array['guestbook_entries', 'notebook_entries'] loop
    execute format('drop policy if exists "public reads approved" on public.%I', t);
    execute format('drop policy if exists "admins read all" on public.%I', t);
    execute format('drop policy if exists "anyone can submit pending" on public.%I', t);
    execute format('drop policy if exists "admins moderate" on public.%I', t);
    execute format('drop policy if exists "admins delete" on public.%I', t);

    execute format($p$create policy "public reads approved" on public.%I
      for select to anon, authenticated using (status = 'approved')$p$, t);
    execute format($p$create policy "admins read all" on public.%I
      for select to authenticated using (public.is_admin())$p$, t);
    execute format($p$create policy "anyone can submit pending" on public.%I
      for insert to anon, authenticated with check (status = 'pending')$p$, t);
    execute format($p$create policy "admins moderate" on public.%I
      for update to authenticated using (public.is_admin()) with check (public.is_admin())$p$, t);
    execute format($p$create policy "admins delete" on public.%I
      for delete to authenticated using (public.is_admin())$p$, t);
  end loop;
end $$;

-- ==========================================================================
-- After running this file:
--   1. Authentication → Sign In / Providers: turn OFF "Allow new users to sign up".
--   2. Authentication → Users → Add user: create your admin email + password.
--   3. Make that user an admin (replace the email):
--
--      insert into public.admins (user_id)
--      select id from auth.users where email = 'you@example.com';
-- ==========================================================================
