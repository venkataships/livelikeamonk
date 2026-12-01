-- LiveLikeAMonk: Isolated life_* tables protected by private.can_access_vault() (single-owner + AAL2 RLS)
-- Applied to Supabase project ucrbocknokusjjayrgpf

create table if not exists public.life_profile (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null default 'Monk',
  protein_target_g integer not null default 150 check (protein_target_g between 30 and 400),
  calories_target integer not null default 2200 check (calories_target between 1000 and 6000),
  fiber_target_g integer not null default 30 check (fiber_target_g between 10 and 100),
  veggie_target_servings numeric(4,1) not null default 4 check (veggie_target_servings >= 0),
  water_target_oz integer not null default 96 check (water_target_oz between 16 and 300),
  steps_target integer not null default 8500 check (steps_target between 1000 and 50000),
  weekly_workout_target smallint not null default 4 check (weekly_workout_target between 1 and 7),
  split_rotation text[] not null default array['push', 'pull', 'legs', 'core'],
  dietary_notes text not null default '',
  north_star text not null default 'Strong body, calm mind, nutrient-rich meals, joyful days.',
  updated_at timestamptz not null default now()
);

-- (Full schema applied via migration `init_livelikeamonk_schema` on ucrbocknokusjjayrgpf across all 12 `life_*` tables with FORCE ROW LEVEL SECURITY + private.can_access_vault())
