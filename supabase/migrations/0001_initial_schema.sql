-- DapurAI initial schema
-- Anonymous-first: no auth; kitchen_sessions acts as the user scope.

-- EXTENSIONS -----------------------------------------------------------
create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- PROFILES -------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text not null default 'Guest',
  created_at timestamptz not null default now()
);

-- KITCHEN SESSIONS ------------------------------------------------------
create table if not exists public.kitchen_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  status text not null default 'active'
    check (status in ('active', 'confirmed', 'expired'))
);

-- INGREDIENTS ------------------------------------------------------------
create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  kitchen_session_id uuid not null references public.kitchen_sessions(id) on delete cascade,
  name text not null,
  category text not null,
  quantity text not null default '1',
  unit text not null default '',
  expiry_date date,
  storage_location text not null default 'refrigerator'
    check (storage_location in ('refrigerator', 'freezer', 'pantry', 'counter')),
  confidence real not null default 1.0,
  is_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists ingredients_session_idx
  on public.ingredients(kitchen_session_id);

-- RECIPES ----------------------------------------------------------------
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kitchen_session_id uuid references public.kitchen_sessions(id) on delete set null,
  recipe_name text not null,
  description text not null default '',
  cuisine text not null default '',
  preparation_time integer not null default 0,
  cooking_time integer not null default 0,
  difficulty text not null default 'Easy'
    check (difficulty in ('Easy', 'Medium', 'Hard')),
  servings integer not null default 2,
  estimated_cost_rm numeric(8,2) not null default 0,
  recipe_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists recipes_session_idx
  on public.recipes(kitchen_session_id);

-- USAGE EVENTS -------------------------------------------------------------
create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kitchen_session_id uuid references public.kitchen_sessions(id) on delete set null,
  event_type text not null,
  event_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists usage_events_session_idx
  on public.usage_events(kitchen_session_id);
create index if not exists usage_events_type_idx
  on public.usage_events(event_type);

-- SHOPPING LIST --------------------------------------------------------------
create table if not exists public.shopping_list (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kitchen_session_id uuid references public.kitchen_sessions(id) on delete cascade,
  ingredient_name text not null,
  quantity text not null default '',
  estimated_price_rm numeric(8,2),
  is_purchased boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists shopping_list_session_idx
  on public.shopping_list(kitchen_session_id);

-- ROW LEVEL SECURITY -----------------------------------------------------------
-- No auth: the anon key is used server-side only (service role), so RLS
-- denies direct client access entirely. All writes go through our API routes.

alter table public.profiles       enable row level security;
alter table public.kitchen_sessions enable row level security;
alter table public.ingredients    enable row level security;
alter table public.recipes        enable row level security;
alter table public.usage_events   enable row level security;
alter table public.shopping_list  enable row level security;

-- No policies created: with RLS enabled and no policies, ALL direct client
-- access is denied. Only the service role (server API routes) can read/write.
