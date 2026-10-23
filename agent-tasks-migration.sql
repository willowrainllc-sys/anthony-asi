-- Anthony Asi — Agent Runtime task queue (aa_agent_tasks)
-- =====================================================================
-- STATUS: NOT APPLIED. As of Oct 23, 2026 none of the aa_* tables exist
-- in the live Supabase project (the base supabase-migration.sql has not
-- been run either — verified via PostgREST 404 / PGRST205). Until this
-- file is run in the Supabase SQL editor, /api/agent/tasks runs on its
-- in-memory store and says so in every response ("store": "memory").
--
-- How to apply (owner or main-chat, when ready):
--   1. Run the base supabase-migration.sql first (creates the aa_* base).
--   2. Run this file.
--   3. Set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY as Netlify env vars
--      on the anthony-asi site (secure flow — values never in this repo).
-- The function probes the table at runtime; if the probe fails it keeps
-- using memory and reports "store": "memory (supabase unavailable)".
--
-- Access model: the task API is a Netlify Function using the
-- service_role key server-side only; the table itself is NOT exposed to
-- anon/authenticated clients (RLS on, no public policies). Owner-mode
-- task types are additionally gated by AGENT_OWNER_TOKEN in the function.

create table if not exists public.aa_agent_tasks (
  id          uuid primary key default gen_random_uuid(),
  app         text not null default 'anthony-asi',
  type        text not null check (type in ('browse','scrape','post','login-check','connector')),
  payload     jsonb not null default '{}'::jsonb,
  status      text not null default 'queued'
              check (status in ('queued','running','done','failed','needs-owner','blocked-gate')),
  result      jsonb,
  actor       text not null default 'owner' check (actor in ('owner','user','schedule')),
  events      jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists aa_agent_tasks_created_idx
  on public.aa_agent_tasks (created_at desc);

create index if not exists aa_agent_tasks_app_status_idx
  on public.aa_agent_tasks (app, status);

alter table public.aa_agent_tasks enable row level security;
-- No policies on purpose: service_role bypasses RLS from the function;
-- browser clients (anon key) get nothing. Add per-user policies only if a
-- future phase lets signed-in users read their own task history.
