-- ============================================================================
-- Anthony Asi — Supabase migration (aa_* tables)
-- ----------------------------------------------------------------------------
-- Run ONCE in the Supabase SQL Editor for the shared project
-- (ref atnnfdpsafhomrpfxbry — the same project Town 360 uses).
-- Dashboard: https://supabase.com/dashboard/project/atnnfdpsafhomrpfxbry/sql
--
-- The Anthony Asi client (src/lib/supabase.ts + src/lib/store.ts) is already
-- wired for these tables. Until this migration is run, the app runs
-- local-only (per-device localStorage) and sync calls no-op — nothing is
-- faked. After running it, signed-in users' conversations, messages,
-- memories and usage sync per-user, enforced by Row-Level Security.
--
-- Pattern mirrors Town 360's backend/schema.sql: every row carries user_id
-- defaulting to auth.uid(), and every policy keys on auth.uid(). The
-- anon key ships in the browser by design; RLS below is the protection.
-- The service_role key must NEVER appear in client code.
--
-- Statements are idempotent (if-not-exists / drop-policy-if-exists), so a
-- re-run after a partial failure is safe.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- aa_conversations — one row per chat. `id` is the client conversation id
-- (text, e.g. "mission-1729..."), so guest data migrates by upsert.
-- ---------------------------------------------------------------------------
create table if not exists public.aa_conversations (
  id         text primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null default 'New chat',
  payload    jsonb not null default '{}'::jsonb,  -- { persona, model, createdAt }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists aa_conversations_user_time_idx
  on public.aa_conversations (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- aa_messages — one row per message; payload carries the full client
-- Message shape (content, images metadata, generatedImage, flags).
-- ---------------------------------------------------------------------------
create table if not exists public.aa_messages (
  id              text primary key,
  conversation_id text not null references public.aa_conversations (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  payload         jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);

create index if not exists aa_messages_conv_time_idx
  on public.aa_messages (conversation_id, created_at asc);
create index if not exists aa_messages_user_idx
  on public.aa_messages (user_id);

-- ---------------------------------------------------------------------------
-- aa_memories — Visible Memory rows (the same rows the Memory page shows;
-- no hidden second store). scope = 'General' or a job label.
-- ---------------------------------------------------------------------------
create table if not exists public.aa_memories (
  id         text primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text       text not null,
  scope      text not null default 'General',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists aa_memories_user_time_idx
  on public.aa_memories (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- aa_usage — per-user metering: one row per (user, week). week_start is
-- the Monday of the meter window (the header meter says "resets Monday").
-- `used` counts metered AI calls (chat completions + image generations).
-- ---------------------------------------------------------------------------
create table if not exists public.aa_usage (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  used       integer not null default 0 check (used >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

-- ============================================================================
-- Row-Level Security — strictly "your rows only" for every operation.
-- (Unlike Town 360's public feed, Anthony Asi data is private: no anon
-- reads at all.)
-- ============================================================================

alter table public.aa_conversations enable row level security;
alter table public.aa_messages      enable row level security;
alter table public.aa_memories      enable row level security;
alter table public.aa_usage         enable row level security;

-- aa_conversations
drop policy if exists "aa_conversations select own" on public.aa_conversations;
create policy "aa_conversations select own" on public.aa_conversations
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "aa_conversations insert own" on public.aa_conversations;
create policy "aa_conversations insert own" on public.aa_conversations
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "aa_conversations update own" on public.aa_conversations;
create policy "aa_conversations update own" on public.aa_conversations
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "aa_conversations delete own" on public.aa_conversations;
create policy "aa_conversations delete own" on public.aa_conversations
  for delete to authenticated using (auth.uid() = user_id);

-- aa_messages
drop policy if exists "aa_messages select own" on public.aa_messages;
create policy "aa_messages select own" on public.aa_messages
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "aa_messages insert own" on public.aa_messages;
create policy "aa_messages insert own" on public.aa_messages
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "aa_messages update own" on public.aa_messages;
create policy "aa_messages update own" on public.aa_messages
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "aa_messages delete own" on public.aa_messages;
create policy "aa_messages delete own" on public.aa_messages
  for delete to authenticated using (auth.uid() = user_id);

-- aa_memories
drop policy if exists "aa_memories select own" on public.aa_memories;
create policy "aa_memories select own" on public.aa_memories
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "aa_memories insert own" on public.aa_memories;
create policy "aa_memories insert own" on public.aa_memories
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "aa_memories update own" on public.aa_memories;
create policy "aa_memories update own" on public.aa_memories
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "aa_memories delete own" on public.aa_memories;
create policy "aa_memories delete own" on public.aa_memories
  for delete to authenticated using (auth.uid() = user_id);

-- aa_usage
drop policy if exists "aa_usage select own" on public.aa_usage;
create policy "aa_usage select own" on public.aa_usage
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "aa_usage insert own" on public.aa_usage;
create policy "aa_usage insert own" on public.aa_usage
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "aa_usage update own" on public.aa_usage;
create policy "aa_usage update own" on public.aa_usage
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "aa_usage delete own" on public.aa_usage;
create policy "aa_usage delete own" on public.aa_usage
  for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- API grants — make the tables reachable through PostgREST; RLS above
-- still gates every row. No anon grants: Anthony Asi data is private.
-- ============================================================================
grant select, insert, update, delete on
  public.aa_conversations, public.aa_messages, public.aa_memories, public.aa_usage
  to authenticated;
grant all on
  public.aa_conversations, public.aa_messages, public.aa_memories, public.aa_usage
  to service_role;

-- ============================================================================
-- ============================================================================
-- AUTH + LEGAL SECTION (added 2026-10-21, auth-legal addendum)
-- ----------------------------------------------------------------------------
-- Implements the setup described in privacy.html / terms.html /
-- delete-account.html:
--   * Session logging: one aa_events row per signup / login / logout /
--     session_revoked / account_deleted / purge, with a device label and a
--     HASHED ip (never a raw ip), readable by the operator via the
--     dashboard only.
--   * The 7-day rule: aa_events rows auto-purge after 7 days (pg_cron,
--     guarded — see below), and account deletion is soft-delete + immediate
--     session revocation, a 7-day grace (cancel by signing back in), then a
--     hard purge of every aa_* row plus the auth record.
--
-- Like the rest of this file, this section is PENDING application: it takes
-- effect only when the whole migration is pasted into the Supabase SQL
-- Editor and run. Nothing here has been applied to the live project.
--
-- Requires the pgcrypto extension for sha256 ip hashing. Supabase projects
-- ship pgcrypto in the `extensions` schema; the create-extension line
-- below is a no-op if it is already there.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- aa_events — session/account event log.
-- user_id is nullable for exactly one reason: the post-purge audit row
-- (event='purge') references NO user — by the time it is written the user
-- and all of their rows are gone, and it must not resurrect a reference.
-- ip_hash is a sha256 hex digest of the client ip as seen by PostgREST
-- (x-forwarded-for), computed server-side in aa_log_event(); raw ips are
-- never stored anywhere in this table.
-- ---------------------------------------------------------------------------
create table if not exists public.aa_events (
  id           bigint generated always as identity primary key,
  user_id      uuid references auth.users (id) on delete cascade,
  event        text not null check (event in
                 ('signup', 'login', 'logout', 'session_revoked',
                  'account_deleted', 'purge')),
  device_label text,
  ip_hash      text,
  created_at   timestamptz not null default now()
);

create index if not exists aa_events_user_time_idx
  on public.aa_events (user_id, created_at desc);
create index if not exists aa_events_time_idx
  on public.aa_events (created_at desc);

-- RLS: locked down. There are deliberately NO policies for anon or
-- authenticated — users can read nothing and write nothing directly.
-- Writes happen only through the security-definer functions below (or the
-- service role); the operator reads via the dashboard / SQL editor.
alter table public.aa_events enable row level security;

revoke all on public.aa_events from anon, authenticated;
grant all on public.aa_events to service_role;

-- ---------------------------------------------------------------------------
-- aa_account_state — per-user account state; this is where the soft-delete
-- marker lives. One row per user (created by aa_soft_delete_account() or
-- lazily by aa_cancel_account_deletion()). Kept separate from the data
-- tables so deletion state survives independently of user content.
-- ---------------------------------------------------------------------------
create table if not exists public.aa_account_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  deleted_at timestamptz,  -- null = account active; set = soft-deleted at
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.aa_account_state enable row level security;

-- Users may read ONLY their own state row (the client needs deleted_at to
-- offer "cancel deletion" during the grace period). No direct writes:
-- changes go through the security-definer functions below.
drop policy if exists "aa_account_state select own" on public.aa_account_state;
create policy "aa_account_state select own" on public.aa_account_state
  for select to authenticated using (auth.uid() = user_id);

revoke all on public.aa_account_state from anon;
grant select on public.aa_account_state to authenticated;
grant all on public.aa_account_state to service_role;

-- ---------------------------------------------------------------------------
-- aa_request_ip_hash() — internal helper: sha256 of the client ip taken
-- from the PostgREST request headers (first x-forwarded-for hop), or null
-- when no ip is available (e.g. called from the SQL editor / cron).
-- ---------------------------------------------------------------------------
create or replace function public.aa_request_ip_hash()
returns text
language plpgsql
stable
as $$
declare
  headers jsonb;
  ip      text;
begin
  begin
    headers := coalesce(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    return null;
  end;
  ip := nullif(split_part(coalesce(headers ->> 'x-forwarded-for', ''), ',', 1), '');
  if ip is null then return null; end if;
  return encode(extensions.digest(ip, 'sha256'), 'hex');
end;
$$;

-- ---------------------------------------------------------------------------
-- aa_log_event(p_event, p_device_label) — the ONLY client write path into
-- aa_events. Security-definer so the insert bypasses the (intentionally
-- policy-less) RLS; the row is always stamped with auth.uid(), so a user
-- can only ever log events for themselves. Fire-and-forget from the
-- client: if this table/function does not exist yet, the client's REST
-- call fails and the session flow continues unaffected.
-- ---------------------------------------------------------------------------
create or replace function public.aa_log_event(
  p_event        text,
  p_device_label text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  if p_event not in ('signup', 'login', 'logout', 'session_revoked',
                     'account_deleted') then
    return;  -- 'purge' rows are written by the purge job only
  end if;
  insert into public.aa_events (user_id, event, device_label, ip_hash)
  values (auth.uid(), p_event, left(p_device_label, 160),
          public.aa_request_ip_hash());
end;
$$;

revoke all on function public.aa_log_event(text, text) from public, anon;
grant execute on function public.aa_log_event(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- aa_admin_daily_summary — operator view (dashboard / SQL editor only;
-- no grants to anon/authenticated). approx_active_sessions is exactly
-- that — an approximation: distinct users with a login in the trailing
-- 7 days and no logout after their last login. It is a summary signal,
-- not a session registry (live sessions live in auth.sessions).
-- ---------------------------------------------------------------------------
create or replace view public.aa_admin_daily_summary as
select
  (created_at at time zone 'UTC')::date as day,
  count(*) filter (where event = 'signup')          as signups,
  count(*) filter (where event = 'login')           as logins,
  count(*) filter (where event = 'logout')          as logouts,
  count(*) filter (where event = 'session_revoked') as sessions_revoked,
  count(*) filter (where event = 'account_deleted') as accounts_deleted,
  count(*) filter (where event = 'purge')           as purges,
  count(distinct user_id)                           as active_users_that_day
from public.aa_events
group by 1
order by 1 desc;

create or replace view public.aa_admin_active_sessions_approx as
select count(distinct e.user_id) as approx_active_sessions
from public.aa_events e
where e.event = 'login'
  and e.created_at > now() - interval '7 days'
  and not exists (
    select 1 from public.aa_events o
    where o.user_id = e.user_id
      and o.event in ('logout', 'session_revoked', 'account_deleted')
      and o.created_at > e.created_at
  );

revoke all on public.aa_admin_daily_summary, public.aa_admin_active_sessions_approx
  from anon, authenticated;
grant select on public.aa_admin_daily_summary, public.aa_admin_active_sessions_approx
  to service_role;

-- ---------------------------------------------------------------------------
-- aa_soft_delete_account() — the in-app "Delete account" action.
-- Immediately: stamps deleted_at (soft delete) and revokes ALL of the
-- user's sessions (deleting auth.sessions rows is what burns the
-- refresh-token family server-side), then logs both events.
-- The account's data rows are NOT deleted here — they go in the hard
-- purge after the 7-day grace (aa_purge_deleted_accounts, below).
-- ---------------------------------------------------------------------------
create or replace function public.aa_soft_delete_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return; end if;

  insert into public.aa_account_state (user_id, deleted_at, updated_at)
  values (uid, now(), now())
  on conflict (user_id)
  do update set deleted_at = now(), updated_at = now();

  -- Revoke every session for this user, everywhere, right now.
  delete from auth.sessions where user_id = uid;

  insert into public.aa_events (user_id, event, device_label, ip_hash)
  values (uid, 'account_deleted', null, public.aa_request_ip_hash()),
         (uid, 'session_revoked', null, public.aa_request_ip_hash());
end;
$$;

revoke all on function public.aa_soft_delete_account() from public, anon;
grant execute on function public.aa_soft_delete_account() to authenticated;

-- ---------------------------------------------------------------------------
-- aa_cancel_account_deletion() — the grace-period undo. The client calls
-- this after a successful sign-in; if the account was soft-deleted less
-- than 7 days ago, the marker is cleared and the account continues
-- untouched ("cancel by signing back in"). Past 7 days the rows are
-- already purged, so there is nothing left to cancel.
-- ---------------------------------------------------------------------------
create or replace function public.aa_cancel_account_deletion()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  was timestamptz;
begin
  if uid is null then return false; end if;
  select deleted_at into was from public.aa_account_state where user_id = uid;
  if was is null then return false; end if;
  if was < now() - interval '7 days' then return false; end if;
  update public.aa_account_state
     set deleted_at = null, updated_at = now()
   where user_id = uid;
  return true;
end;
$$;

revoke all on function public.aa_cancel_account_deletion() from public, anon;
grant execute on function public.aa_cancel_account_deletion() to authenticated;

-- ---------------------------------------------------------------------------
-- aa_hard_purge_user(p_user_id) — permanent erasure of ONE user.
-- Deletes rows across the aa_* tables in FK-safe order (messages before
-- conversations; everything before the auth record), then the auth
-- record itself (deleting auth.users cascades any stragglers: identities,
-- sessions, and any remaining FK-referencing rows).
-- Operator / service-role only: NOT granted to authenticated — a user
-- must never be able to invoke a hard purge directly. Note: erasing the
-- auth record from SQL works on Supabase, but the dashboard user-delete
-- or the Admin API is an equally valid operator path to the same end.
-- ---------------------------------------------------------------------------
create or replace function public.aa_hard_purge_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then return; end if;
  delete from public.aa_messages      where user_id = p_user_id;
  delete from public.aa_memories      where user_id = p_user_id;
  delete from public.aa_usage         where user_id = p_user_id;
  delete from public.aa_conversations where user_id = p_user_id;
  delete from public.aa_events        where user_id = p_user_id;
  delete from public.aa_account_state where user_id = p_user_id;
  delete from auth.users              where id = p_user_id;
end;
$$;

revoke all on function public.aa_hard_purge_user(uuid) from public, anon, authenticated;
grant execute on function public.aa_hard_purge_user(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- aa_purge_deleted_accounts() — the grace-purge job body. Every user
-- soft-deleted more than 7 days ago is hard-purged. After each purge it
-- writes ONE audit row with user_id = NULL and event = 'purge': the row
-- records that a purge happened and when, and — by design — contains no
-- personal data and no reference to who was purged (their aa_events rows
-- are deleted by the purge itself).
-- ---------------------------------------------------------------------------
create or replace function public.aa_purge_deleted_accounts()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  purged integer := 0;
begin
  for target in
    select user_id from public.aa_account_state
     where deleted_at is not null
       and deleted_at < now() - interval '7 days'
  loop
    perform public.aa_hard_purge_user(target);
    insert into public.aa_events (user_id, event, device_label, ip_hash)
    values (null, 'purge', null, null);
    purged := purged + 1;
  end loop;
  return purged;
end;
$$;

revoke all on function public.aa_purge_deleted_accounts() from public, anon, authenticated;
grant execute on function public.aa_purge_deleted_accounts() to service_role;

-- ---------------------------------------------------------------------------
-- aa_purge_old_events() — the 7-day rule for the session log itself.
-- Deletes every aa_events row older than 7 days (including old 'purge'
-- audit rows — the log keeps nothing past 7 days, per the privacy page).
-- ---------------------------------------------------------------------------
create or replace function public.aa_purge_old_events()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  delete from public.aa_events where created_at < now() - interval '7 days';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.aa_purge_old_events() from public, anon, authenticated;
grant execute on function public.aa_purge_old_events() to service_role;

-- ---------------------------------------------------------------------------
-- Cron schedules (pg_cron) — GUARDED: if the pg_cron extension is not
-- installed in this project, the whole block no-ops and the schedules
-- simply don't exist (the two functions above can still be run by hand
-- or by any external scheduler). To enable: Dashboard → Database →
-- Extensions → pg_cron, then re-run this file (or just this block).
-- Jobs: event-log purge nightly 03:17 UTC; deleted-account grace purge
-- nightly 03:37 UTC (off the round hour, deliberately).
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('aa-purge-old-events')
      where exists (select 1 from cron.job where jobname = 'aa-purge-old-events');
    perform cron.schedule(
      'aa-purge-old-events', '17 3 * * *',
      'select public.aa_purge_old_events()');

    perform cron.unschedule('aa-purge-deleted-accounts')
      where exists (select 1 from cron.job where jobname = 'aa-purge-deleted-accounts');
    perform cron.schedule(
      'aa-purge-deleted-accounts', '37 3 * * *',
      'select public.aa_purge_deleted_accounts()');
  else
    raise notice 'pg_cron not installed — aa_* purge schedules skipped (functions can be run manually).';
  end if;
exception when others then
  raise notice 'pg_cron scheduling skipped (%). Purge functions remain available to run manually.', sqlerrm;
end;
$$;

-- ============================================================================
-- TASKS + ARTIFACTS SECTION (added 2026-10-21, mockup build)
-- ----------------------------------------------------------------------------
-- The agent-task model behind the "Active Task & Resources" panel:
-- every quick action creates an aa_tasks row; when the run finishes it
-- produces an aa_artifacts row (the real output the chat card downloads).
-- Same posture as the rest of this file: PENDING — nothing here has been
-- applied to the live project. Until it is, the client runs the identical
-- shapes on its per-user local data layer and these sync calls no-op.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- aa_tasks — one row per agent task the user assigns.
-- status: running -> completed | failed (mirrors the real request
-- lifecycle; the client never writes a status the backend didn't reach).
-- ---------------------------------------------------------------------------
create table if not exists public.aa_tasks (
  id              text primary key,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id text references public.aa_conversations (id) on delete set null,
  title           text not null,
  kind            text not null check (kind in ('research', 'draft', 'estimate', 'image', 'chat')),
  status          text not null check (status in ('running', 'completed', 'failed')),
  prompt          text not null default '',
  artifact_id     text,
  error           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists aa_tasks_user_time_idx
  on public.aa_tasks (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- aa_artifacts — one row per file a task/agent reply produces.
-- content holds the document text (markdown) or, for images, the image
-- URL; the chat artifact card's Download serves exactly this content.
-- ---------------------------------------------------------------------------
create table if not exists public.aa_artifacts (
  id              text primary key,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id         text references public.aa_tasks (id) on delete set null,
  conversation_id text references public.aa_conversations (id) on delete set null,
  message_id      text,
  title           text not null,
  kind            text not null check (kind in ('document', 'image', 'research', 'estimate')),
  mime            text not null default 'text/markdown',
  content         text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists aa_artifacts_user_time_idx
  on public.aa_artifacts (user_id, updated_at desc);
create index if not exists aa_artifacts_task_idx
  on public.aa_artifacts (task_id);

-- RLS — strictly own-rows, same pattern as every other aa_* table.
alter table public.aa_tasks     enable row level security;
alter table public.aa_artifacts enable row level security;

drop policy if exists "aa_tasks select own" on public.aa_tasks;
create policy "aa_tasks select own" on public.aa_tasks
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "aa_tasks insert own" on public.aa_tasks;
create policy "aa_tasks insert own" on public.aa_tasks
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "aa_tasks update own" on public.aa_tasks;
create policy "aa_tasks update own" on public.aa_tasks
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "aa_tasks delete own" on public.aa_tasks;
create policy "aa_tasks delete own" on public.aa_tasks
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "aa_artifacts select own" on public.aa_artifacts;
create policy "aa_artifacts select own" on public.aa_artifacts
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "aa_artifacts insert own" on public.aa_artifacts;
create policy "aa_artifacts insert own" on public.aa_artifacts
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "aa_artifacts update own" on public.aa_artifacts;
create policy "aa_artifacts update own" on public.aa_artifacts
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "aa_artifacts delete own" on public.aa_artifacts;
create policy "aa_artifacts delete own" on public.aa_artifacts
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.aa_tasks, public.aa_artifacts
  to authenticated;
grant all on public.aa_tasks, public.aa_artifacts to service_role;

-- Hard purge learns the two new tables (FK-safe order: artifacts before
-- tasks, both before conversations and the auth record). This replaces
-- the auth-legal definition above with an identical one plus these rows.
create or replace function public.aa_hard_purge_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then return; end if;
  delete from public.aa_artifacts     where user_id = p_user_id;
  delete from public.aa_tasks         where user_id = p_user_id;
  delete from public.aa_messages      where user_id = p_user_id;
  delete from public.aa_memories      where user_id = p_user_id;
  delete from public.aa_usage         where user_id = p_user_id;
  delete from public.aa_conversations where user_id = p_user_id;
  delete from public.aa_events        where user_id = p_user_id;
  delete from public.aa_account_state where user_id = p_user_id;
  delete from auth.users              where id = p_user_id;
end;
$$;

revoke all on function public.aa_hard_purge_user(uuid) from public, anon, authenticated;
grant execute on function public.aa_hard_purge_user(uuid) to service_role;

-- ============================================================================
-- Auth provider checklist (dashboard, one-time — NOT SQL):
--   Authentication → Providers → Email: enabled, magic link on (default).
--   Authentication → Providers → Google: enable + paste the Google OAuth
--     client id/secret (Google Cloud Console) — the only step that needs
--     an owner credential.
--   Authentication → URL Configuration → Redirect URLs: add the site
--     origin(s), e.g. https://anthony-asi.netlify.app/ (and localhost for
--     dev) so magic-link/OAuth returns land back in the app.
-- ============================================================================

-- ===========================================================================
-- GAP-CLOSURE SECTION (added 2026-10-21, gap-closure pass) — PENDING
-- ----------------------------------------------------------------------------
-- Same posture as every section above: NOTHING here has been applied to
-- the live project. The client already runs these shapes locally per
-- user scope; these statements make the backend match when the file is
-- next pasted into the SQL Editor.
--   * aa_conversations gains pinned / archived (conversation management:
--     pin + archive, leader pattern). The client also mirrors both flags
--     inside payload jsonb, so sync works even before this runs.
--   * aa_tasks status gains 'cancelled' (task cancel). The client writes
--     'cancelled' locally today; the widened CHECK lets it sync.
-- ===========================================================================

alter table public.aa_conversations
  add column if not exists pinned boolean not null default false;
alter table public.aa_conversations
  add column if not exists archived boolean not null default false;

create index if not exists aa_conversations_user_pin_idx
  on public.aa_conversations (user_id, pinned desc, updated_at desc);

-- Widen the aa_tasks status CHECK to include 'cancelled'. The original
-- constraint name is the Postgres default for the inline CHECK; drop it
-- if present, then add the widened one (idempotent via the DO guard).
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'aa_tasks_status_check'
      and conrelid = 'public.aa_tasks'::regclass
  ) then
    alter table public.aa_tasks drop constraint aa_tasks_status_check;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'aa_tasks_status_check_v2'
      and conrelid = 'public.aa_tasks'::regclass
  ) then
    alter table public.aa_tasks
      add constraint aa_tasks_status_check_v2
      check (status in ('running', 'completed', 'failed', 'cancelled'));
  end if;
exception when others then
  raise notice 'aa_tasks status widen skipped (%).', sqlerrm;
end;
$$;
