-- DapurAI: kitchen equipment + cooking preferences
-- Adds persistent storage for appliances, basic equipment, and cooking
-- time preference, scoped to anonymous profiles (existing architecture).

-- KITCHEN PREFERENCES ------------------------------------------------------
-- One row per profile: what equipment the user owns and their saved
-- cooking preferences. Kept separate from ingredients (food) on purpose.
create table if not exists public.kitchen_preferences (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  appliances jsonb not null default '[]'::jsonb,
  basic_equipment jsonb not null default '[]'::jsonb,
  cooking_time_preference text,
  updated_at timestamptz not null default now(),
  constraint cooking_time_preference_check check (
    cooking_time_preference is null or cooking_time_preference in (
      'under-10', '10-15', '15-30', '30-45', '45-60', '60-plus'
    )
  )
);

create index if not exists kitchen_preferences_profile_idx
  on public.kitchen_preferences(profile_id);

-- ROW LEVEL SECURITY -------------------------------------------------------
-- Same posture as the other tables: RLS on, no policies, service-role
-- access only through the API routes.
alter table public.kitchen_preferences enable row level security;
