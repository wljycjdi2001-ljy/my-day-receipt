-- Optional Supabase persistence schema for MY DAY RECEIPT
-- Run once in Supabase SQL Editor to persist funnel telemetry & rate limits.

create table if not exists public.user_events (
  id bigint generated always as identity primary key,
  session_id text not null,
  event_name text not null,
  locale text not null default 'ko',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_events_event_created
  on public.user_events (event_name, created_at desc);

create table if not exists public.daily_rate_limits (
  bucket_key text primary key,
  count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.user_events enable row level security;
alter table public.daily_rate_limits enable row level security;
-- Server routes access via SUPABASE_SERVICE_ROLE_KEY only (zero anon direct writes).
