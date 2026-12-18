create table if not exists public.login_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  college_id text,
  college_name text,
  district text,
  full_name text,
  email text,
  mobile text,
  login_at timestamptz not null default now(),
  login_date date not null default (timezone('Asia/Kolkata', now())::date),
  created_at timestamptz not null default now()
);

create index if not exists login_events_login_date_idx
  on public.login_events (login_date);

create index if not exists login_events_user_date_idx
  on public.login_events (user_id, login_date);

create table if not exists public.login_feed_subscribers (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  api_key_hash text not null unique,
  webhook_url text,
  webhook_secret text,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '1 year'),
  constraint login_feed_subscribers_client_name_nonempty check (length(trim(client_name)) > 0),
  constraint login_feed_subscribers_api_key_hash_valid check (api_key_hash ~ '^[a-f0-9]{64}$')
);

create index if not exists login_feed_subscribers_active_expiry_idx
  on public.login_feed_subscribers (active, expires_at);

create table if not exists public.login_feed_deliveries (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references public.login_feed_subscribers(id) on delete cascade,
  digest_date date not null,
  status text not null check (status in ('success', 'failed')),
  response_status integer,
  error text,
  attempted_at timestamptz not null default now()
);

create index if not exists login_feed_deliveries_subscriber_date_idx
  on public.login_feed_deliveries (subscriber_id, digest_date, attempted_at desc);

create or replace function public.set_login_feed_subscriber_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_login_feed_subscriber_updated_at on public.login_feed_subscribers;
create trigger set_login_feed_subscriber_updated_at
before update on public.login_feed_subscribers
for each row execute function public.set_login_feed_subscriber_updated_at();

alter table public.login_events enable row level security;
alter table public.login_feed_subscribers enable row level security;
alter table public.login_feed_deliveries enable row level security;
