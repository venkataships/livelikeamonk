-- Additive migration: 6-Part Life Game, Guided 1-Day Reset Protocol & Daily Levers
-- Strictly isolated to public.life_* tables (protected by FORCE RLS + private.can_access_vault())

alter table public.life_profile
  add column if not exists life_game jsonb not null default '{}'::jsonb,
  add column if not exists reset_protocol jsonb not null default '{}'::jsonb;

alter table public.life_daily_checkins
  add column if not exists completed_levers jsonb not null default '[]'::jsonb;
