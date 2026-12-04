-- Additive migration: Daily Dopamine-Healing & Brain-Rotting Habit Logger
-- Strictly isolated to public.life_daily_checkins (protected by FORCE RLS + private.can_access_vault())

alter table public.life_daily_checkins
  add column if not exists dopamine_habits jsonb not null default '[]'::jsonb;
