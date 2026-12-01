-- Additive migration: Daily overall iPhone Screen Time tracking & target
-- Strictly isolated to public.life_* tables (protected by FORCE RLS + private.can_access_vault())

alter table public.life_daily_checkins
  add column if not exists screen_time_minutes integer check (screen_time_minutes is null or (screen_time_minutes >= 0 and screen_time_minutes <= 1440)),
  add column if not exists phone_pickups integer check (phone_pickups is null or (phone_pickups >= 0 and phone_pickups <= 1000));

alter table public.life_profile
  add column if not exists screen_time_target_minutes integer not null default 120 check (screen_time_target_minutes between 15 and 720);
