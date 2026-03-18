-- ─────────────────────────────────────────────────────────────────
-- Additional database functions
-- ─────────────────────────────────────────────────────────────────

-- Increment video view count atomically
create or replace function increment_view_count(p_video_id uuid)
returns void language sql security definer as $$
  update generated_videos set view_count = view_count + 1 where id = p_video_id;
$$;

-- Increment download count
create or replace function increment_download_count(p_video_id uuid)
returns void language sql security definer as $$
  update generated_videos set download_count = download_count + 1 where id = p_video_id;
$$;

-- Admin: get platform stats
create or replace function get_platform_stats()
returns json language sql security definer as $$
  select json_build_object(
    'total_coaches',    (select count(*) from profiles where role = 'coach'),
    'total_videos',     (select count(*) from generated_videos),
    'active_subs',      (select count(*) from subscriptions where status in ('active','trialing')),
    'videos_this_month',(select count(*) from generated_videos where created_at >= date_trunc('month', now())),
    'avatars_ready',    (select count(*) from avatars where status = 'ready'),
    'mrr_cents',        (
      select coalesce(sum(
        case plan
          when 'starter' then 4900
          when 'pro'     then 9900
          when 'agency'  then 24900
          else 0
        end
      ), 0)
      from subscriptions where status = 'active'
    )
  );
$$;

-- Check if coach has capacity for more videos this month
create or replace function can_generate_video(p_coach_id uuid)
returns boolean language sql stable security definer as $$
  select (
    get_current_month_usage(p_coach_id) < coalesce(
      (select videos_per_month from subscriptions where coach_id = p_coach_id limit 1),
      0
    )
    and
    coalesce(
      (select status from subscriptions where coach_id = p_coach_id limit 1),
      'inactive'
    ) in ('active', 'trialing')
  );
$$;
