create extension if not exists "pgcrypto";

create table if not exists public.tours (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  country text not null,
  destination text not null,
  region text not null,
  subtitle text,
  image_url text,
  duration_days integer not null check (duration_days > 0),
  price_mnt integer not null check (price_mnt > 0),
  popularity_score numeric(6, 3) not null default 0,
  booking_count integer not null default 0,
  search_count integer not null default 0,
  trend_score numeric(6, 3) not null default 0,
  tier text not null check (tier in ('economy', 'standard', 'premium')),
  interests text[] not null default '{}',
  available_from date not null,
  available_to date not null,
  next_available date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.destinations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  country text not null,
  region text not null,
  summary text not null,
  best_season text,
  highlights text[] not null default '{}',
  average_budget_mnt integer,
  created_at timestamptz not null default now()
);

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  role text not null check (role in ('user', 'admin')),
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.app_users(id) on delete set null,
  title text,
  traveler_origin text not null default 'Mongolia',
  context jsonb not null default '{}'::jsonb,
  last_intent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.search_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.chat_sessions(id) on delete set null,
  traveler_origin text not null default 'Mongolia',
  query text not null,
  parsed_intent text,
  budget_mnt integer,
  duration_days integer,
  requested_destination text,
  interests text[] not null default '{}',
  returned_tour_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.booking_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.chat_sessions(id) on delete set null,
  tour_id uuid not null references public.tours(id) on delete cascade,
  traveler_origin text not null default 'Mongolia',
  created_at timestamptz not null default now()
);

create table if not exists public.tour_click_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.chat_sessions(id) on delete set null,
  tour_id uuid not null references public.tours(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  tour_id uuid not null references public.tours(id) on delete cascade,
  channels text[] not null default array['in_app']::text[]
    check (
      cardinality(channels) > 0
      and channels <@ array['in_app', 'email', 'telegram']::text[]
    ),
  target_price_mnt integer check (target_price_mnt > 0),
  notify_on_availability boolean not null default true,
  last_notified_price_mnt integer,
  last_notified_next_available date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, tour_id)
);

create table if not exists public.alert_notifications (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.alert_subscriptions(id) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade,
  tour_id uuid not null references public.tours(id) on delete cascade,
  channel text not null check (channel in ('in_app', 'email', 'telegram')),
  event_type text not null check (event_type in ('price_drop', 'availability_change')),
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists tours_price_mnt_idx on public.tours(price_mnt);
create index if not exists tours_duration_days_idx on public.tours(duration_days);
create index if not exists tours_trend_score_idx on public.tours(trend_score desc);
create index if not exists tours_destination_idx on public.tours(destination);
create index if not exists tours_country_idx on public.tours(country);
create index if not exists app_users_role_idx on public.app_users(role);
create index if not exists chat_sessions_user_updated_idx on public.chat_sessions(user_id, updated_at desc);
create index if not exists search_events_created_at_idx on public.search_events(created_at desc);
create index if not exists booking_events_created_at_idx on public.booking_events(created_at desc);
create index if not exists tour_click_events_created_at_idx on public.tour_click_events(created_at desc);
create index if not exists chat_messages_session_created_idx on public.chat_messages(session_id, created_at desc);
create index if not exists alert_subscriptions_user_updated_idx on public.alert_subscriptions(user_id, updated_at desc);
create index if not exists alert_subscriptions_tour_active_idx on public.alert_subscriptions(tour_id) where is_active = true;
create index if not exists alert_notifications_user_created_idx on public.alert_notifications(user_id, created_at desc);
create index if not exists alert_notifications_user_unread_idx on public.alert_notifications(user_id, is_read, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_tours_updated_at on public.tours;
create trigger set_tours_updated_at
before update on public.tours
for each row
execute function public.set_updated_at();

drop trigger if exists set_chat_sessions_updated_at on public.chat_sessions;
create trigger set_chat_sessions_updated_at
before update on public.chat_sessions
for each row
execute function public.set_updated_at();

drop trigger if exists set_app_users_updated_at on public.app_users;
create trigger set_app_users_updated_at
before update on public.app_users
for each row
execute function public.set_updated_at();

drop trigger if exists set_alert_subscriptions_updated_at on public.alert_subscriptions;
create trigger set_alert_subscriptions_updated_at
before update on public.alert_subscriptions
for each row
execute function public.set_updated_at();
