-- ─────────────────────────────────────────────────────────────────
-- CoachTwin Database Schema — Production
-- Run this in Supabase Studio > SQL Editor
-- ─────────────────────────────────────────────────────────────────

-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";

-- ─── Enums ──────────────────────────────────────────────────────
do $$ begin
  create type avatar_status as enum ('not_started','uploaded','processing','ready','failed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type job_status as enum ('queued','processing','completed','failed','cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type subscription_status as enum ('active','inactive','trialing','past_due','cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type plan_name as enum ('starter','pro','agency');
exception when duplicate_object then null; end $$;
do $$ begin
  create type camera_angle as enum ('front','front_45','side','rear','overhead');
exception when duplicate_object then null; end $$;
do $$ begin
  create type orientation as enum ('vertical','horizontal','square');
exception when duplicate_object then null; end $$;

-- ─── Profiles ───────────────────────────────────────────────────
create table if not exists profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  full_name     text,
  bio           text,
  instagram_handle text,
  avatar_url    text,
  role          text not null default 'coach' check (role in ('coach','admin')),
  onboarding_complete boolean not null default false,
  onboarding_step     integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_profiles_email on profiles(email);
create index if not exists idx_profiles_role   on profiles(role);

-- ─── Branding Settings ──────────────────────────────────────────
create table if not exists branding_settings (
  id              uuid primary key default uuid_generate_v4(),
  coach_id        uuid not null references profiles(id) on delete cascade unique,
  brand_name      text,
  primary_color   text not null default '#d4f53c',
  secondary_color text not null default '#ffffff',
  logo_url        text,
  branding_style  text not null default 'minimal' check (branding_style in ('minimal','bold','sport')),
  watermark_enabled     boolean not null default true,
  text_overlay_enabled  boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ─── Subscriptions ──────────────────────────────────────────────
create table if not exists subscriptions (
  id                      uuid primary key default uuid_generate_v4(),
  coach_id                uuid not null references profiles(id) on delete cascade unique,
  stripe_customer_id      text unique,
  stripe_subscription_id  text unique,
  plan                    plan_name not null default 'pro',
  status                  subscription_status not null default 'trialing',
  videos_per_month        integer not null default 100,
  current_period_start    timestamptz,
  current_period_end      timestamptz,
  trial_end               timestamptz,
  cancel_at_period_end    boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index if not exists idx_subscriptions_coach          on subscriptions(coach_id);
create index if not exists idx_subscriptions_stripe_customer on subscriptions(stripe_customer_id);
create index if not exists idx_subscriptions_stripe_sub      on subscriptions(stripe_subscription_id);

-- ─── Avatars ────────────────────────────────────────────────────
create table if not exists avatars (
  id                  uuid primary key default uuid_generate_v4(),
  coach_id            uuid not null references profiles(id) on delete cascade unique,
  status              avatar_status not null default 'not_started',
  provider            text not null default 'mock',
  provider_avatar_id  text,
  provider_metadata   jsonb,
  error_message       text,
  ready_at            timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists idx_avatars_coach  on avatars(coach_id);
create index if not exists idx_avatars_status on avatars(status);

-- ─── Avatar Uploads ─────────────────────────────────────────────
create table if not exists avatar_uploads (
  id              uuid primary key default uuid_generate_v4(),
  coach_id        uuid not null references profiles(id) on delete cascade,
  avatar_id       uuid references avatars(id) on delete set null,
  file_name       text not null,
  file_size       bigint not null,
  mime_type       text not null,
  storage_path    text not null,
  storage_url     text,
  duration_seconds integer,
  status          text not null default 'pending' check (status in ('pending','processing','completed','failed')),
  error_message   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists idx_avatar_uploads_coach  on avatar_uploads(coach_id);
create index if not exists idx_avatar_uploads_avatar on avatar_uploads(avatar_id);

-- ─── Exercises ──────────────────────────────────────────────────
create table if not exists exercises (
  id                    uuid primary key default uuid_generate_v4(),
  name                  text not null,
  slug                  text not null unique,
  primary_muscle_group  text not null,
  movement_pattern      text not null,
  equipment             text not null,
  default_camera_angle  camera_angle not null default 'front_45',
  coaching_cues         text[],
  description           text,
  active                boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index if not exists idx_exercises_slug   on exercises(slug);
create index if not exists idx_exercises_active on exercises(active);
create index if not exists idx_exercises_name   on exercises using gin(name gin_trgm_ops);

-- ─── Generation Jobs ────────────────────────────────────────────
create table if not exists generation_jobs (
  id                    uuid primary key default uuid_generate_v4(),
  coach_id              uuid not null references profiles(id) on delete cascade,
  avatar_id             uuid references avatars(id) on delete set null,
  exercise_id           uuid not null references exercises(id),
  status                job_status not null default 'queued',
  camera_angle          camera_angle not null default 'front_45',
  orientation           orientation not null default 'vertical',
  logo_enabled          boolean not null default true,
  text_overlay_enabled  boolean not null default true,
  brand_color           text,
  provider              text not null default 'mock',
  provider_job_id       text,
  provider_metadata     jsonb,
  error_message         text,
  retry_count           integer not null default 0,
  queued_at             timestamptz not null default now(),
  started_at            timestamptz,
  completed_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index if not exists idx_jobs_coach       on generation_jobs(coach_id);
create index if not exists idx_jobs_status      on generation_jobs(status);
create index if not exists idx_jobs_exercise    on generation_jobs(exercise_id);
create index if not exists idx_jobs_created     on generation_jobs(created_at desc);

-- ─── Generated Videos ───────────────────────────────────────────
create table if not exists generated_videos (
  id                uuid primary key default uuid_generate_v4(),
  coach_id          uuid not null references profiles(id) on delete cascade,
  job_id            uuid not null references generation_jobs(id) on delete cascade unique,
  exercise_id       uuid not null references exercises(id),
  title             text,
  description       text,
  storage_path      text,
  storage_url       text,
  thumbnail_path    text,
  thumbnail_url     text,
  duration_seconds  integer,
  file_size         bigint,
  mime_type         text,
  tags              text[],
  embed_token       text not null default encode(gen_random_bytes(16), 'hex'),
  view_count        integer not null default 0,
  download_count    integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists idx_videos_coach    on generated_videos(coach_id);
create index if not exists idx_videos_exercise on generated_videos(exercise_id);
create index if not exists idx_videos_created  on generated_videos(created_at desc);
create index if not exists idx_videos_token    on generated_videos(embed_token);

-- ─── Usage Records ──────────────────────────────────────────────
create table if not exists usage_records (
  id          uuid primary key default uuid_generate_v4(),
  coach_id    uuid not null references profiles(id) on delete cascade,
  job_id      uuid references generation_jobs(id) on delete set null,
  period_year integer not null,
  period_month integer not null,
  created_at  timestamptz not null default now()
);
create index if not exists idx_usage_coach  on usage_records(coach_id);
create index if not exists idx_usage_period on usage_records(coach_id, period_year, period_month);

-- ─── Webhooks Log ───────────────────────────────────────────────
create table if not exists webhooks (
  id          uuid primary key default uuid_generate_v4(),
  provider    text not null,
  event_type  text not null,
  payload     jsonb,
  processed   boolean not null default false,
  error       text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_webhooks_provider on webhooks(provider);
create index if not exists idx_webhooks_created  on webhooks(created_at desc);

-- ─── Email Queue ─────────────────────────────────────────────────
create table if not exists email_queue (
  id          uuid primary key default uuid_generate_v4(),
  coach_id    uuid references profiles(id) on delete cascade,
  to_email    text not null,
  template    text not null,
  payload     jsonb not null default '{}',
  status      text not null default 'pending' check (status in ('pending','sent','failed')),
  attempts    integer not null default 0,
  sent_at     timestamptz,
  error       text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_email_queue_status on email_queue(status);
create index if not exists idx_email_queue_coach  on email_queue(coach_id);

-- ─── Updated_at trigger ─────────────────────────────────────────
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  for t in select unnest(array[
    'profiles','branding_settings','subscriptions','avatars',
    'avatar_uploads','exercises','generation_jobs','generated_videos'
  ]) loop
    execute format('drop trigger if exists trg_updated_at on %I', t);
    execute format('create trigger trg_updated_at before update on %I for each row execute function update_updated_at()', t);
  end loop;
end $$;

-- ─── Auto-create profile on signup ──────────────────────────────
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  plan_limit integer := 100;
begin
  -- Profile
  insert into profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1))
  )
  on conflict (id) do nothing;

  -- Branding
  insert into branding_settings (coach_id)
  values (new.id)
  on conflict (coach_id) do nothing;

  -- Subscription (trialing)
  insert into subscriptions (
    coach_id, plan, status, videos_per_month,
    trial_end, current_period_end
  ) values (
    new.id, 'pro', 'trialing', 100,
    now() + interval '14 days',
    now() + interval '14 days'
  )
  on conflict (coach_id) do nothing;

  -- Avatar placeholder
  insert into avatars (coach_id, status, provider)
  values (new.id, 'not_started', coalesce(current_setting('app.avatar_provider', true), 'mock'))
  on conflict (coach_id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ─── Monthly usage function ──────────────────────────────────────
create or replace function get_current_month_usage(p_coach_id uuid)
returns integer language sql stable as $$
  select count(*)::integer
  from generation_jobs
  where coach_id    = p_coach_id
    and status      = 'completed'
    and completed_at >= date_trunc('month', now())
    and completed_at <  date_trunc('month', now()) + interval '1 month';
$$;

-- ─── RLS ────────────────────────────────────────────────────────
alter table profiles           enable row level security;
alter table branding_settings  enable row level security;
alter table subscriptions      enable row level security;
alter table avatars             enable row level security;
alter table avatar_uploads     enable row level security;
alter table exercises          enable row level security;
alter table generation_jobs    enable row level security;
alter table generated_videos   enable row level security;
alter table usage_records      enable row level security;
alter table email_queue        enable row level security;

-- Drop existing policies before recreating (idempotent)
do $$ declare pol record; begin
  for pol in select policyname, tablename from pg_policies
    where schemaname = 'public' loop
    execute format('drop policy if exists %I on %I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- Profiles
create policy "profiles_select_own"  on profiles for select  using (auth.uid() = id);
create policy "profiles_update_own"  on profiles for update  using (auth.uid() = id);
create policy "profiles_admin_all"   on profiles for all     using ((select role from profiles where id = auth.uid()) = 'admin');

-- Branding
create policy "branding_select_own"  on branding_settings for select  using (auth.uid() = coach_id);
create policy "branding_insert_own"  on branding_settings for insert  with check (auth.uid() = coach_id);
create policy "branding_update_own"  on branding_settings for update  using (auth.uid() = coach_id);

-- Subscriptions
create policy "subs_select_own"  on subscriptions for select using (auth.uid() = coach_id);
create policy "subs_update_own"  on subscriptions for update using (auth.uid() = coach_id);

-- Avatars
create policy "avatars_select_own"  on avatars for select using (auth.uid() = coach_id);
create policy "avatars_update_own"  on avatars for update using (auth.uid() = coach_id);

-- Avatar uploads
create policy "uploads_select_own" on avatar_uploads for select using (auth.uid() = coach_id);
create policy "uploads_insert_own" on avatar_uploads for insert with check (auth.uid() = coach_id);

-- Exercises — all authenticated users can read
create policy "exercises_read_all" on exercises for select using (auth.role() = 'authenticated');

-- Generation jobs
create policy "jobs_select_own"  on generation_jobs for select using (auth.uid() = coach_id);
create policy "jobs_insert_own"  on generation_jobs for insert with check (auth.uid() = coach_id);
create policy "jobs_update_own"  on generation_jobs for update using (auth.uid() = coach_id);

-- Generated videos
create policy "videos_select_own"   on generated_videos for select using (auth.uid() = coach_id);
create policy "videos_insert_own"   on generated_videos for insert with check (auth.uid() = coach_id);
create policy "videos_update_own"   on generated_videos for update using (auth.uid() = coach_id);
create policy "videos_public_embed" on generated_videos for select using (embed_token is not null);

-- Usage records
create policy "usage_select_own" on usage_records for select using (auth.uid() = coach_id);

-- Email queue
create policy "email_own" on email_queue for select using (auth.uid() = coach_id);

-- ─── Storage Buckets (run separately or via dashboard) ──────────
-- avatar-uploads: authenticated upload, private read via service role
-- generated-videos: owner-only
-- thumbnails: public read
-- brand-assets: owner upload/read
