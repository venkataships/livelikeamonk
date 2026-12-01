-- Additive migration: body baseline fields on life_profile (height, starting/goal weight, age)

alter table public.life_profile
  add column if not exists height_inches numeric(4,1)
    check (height_inches is null or (height_inches >= 36 and height_inches <= 96)),
  add column if not exists starting_weight_lbs numeric(5,1)
    check (starting_weight_lbs is null or (starting_weight_lbs > 40 and starting_weight_lbs < 600)),
  add column if not exists goal_weight_lbs numeric(5,1)
    check (goal_weight_lbs is null or (goal_weight_lbs > 40 and goal_weight_lbs < 600)),
  add column if not exists age smallint
    check (age is null or (age >= 13 and age <= 120));
