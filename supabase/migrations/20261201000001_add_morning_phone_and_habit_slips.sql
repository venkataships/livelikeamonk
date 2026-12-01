-- Additive migration: morning wake time, phone-in-bed minutes, and habit moment/drift fields

alter table public.life_daily_checkins
  add column if not exists wake_time text,
  add column if not exists morning_phone_minutes integer
    check (morning_phone_minutes is null or (morning_phone_minutes >= 0 and morning_phone_minutes <= 300));

alter table public.life_impulse_logs
  add column if not exists occurred_time text not null default '',
  add column if not exists duration_minutes integer
    check (duration_minutes is null or (duration_minutes >= 0 and duration_minutes <= 600)),
  add column if not exists tomorrow_fix text not null default '';

alter table public.life_impulse_logs
  drop constraint if exists life_impulse_logs_impulse_type_check;
alter table public.life_impulse_logs
  add constraint life_impulse_logs_impulse_type_check
    check (impulse_type in (
      'morning_phone',
      'doomscrolling',
      'food_craving',
      'skip_workout',
      'procrastination',
      'sleep_drift',
      'impulse_spend',
      'late_sleep',
      'other'
    ));

alter table public.life_impulse_logs
  drop constraint if exists life_impulse_logs_halt_trigger_check;
alter table public.life_impulse_logs
  add constraint life_impulse_logs_halt_trigger_check
    check (halt_trigger in (
      'autopilot',
      'hungry',
      'angry_stressed',
      'lonely_bored',
      'tired'
    ));
