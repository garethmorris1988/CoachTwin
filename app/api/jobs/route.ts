import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getVideoProvider } from '@/lib/providers';
import { enqueueEmail } from '@/lib/email';
import type { GenerateVideoFormData } from '@/types';

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body: GenerateVideoFormData = await req.json();

  if (!body.exerciseId) {
    return NextResponse.json({ error: 'exerciseId is required' }, { status: 400 });
  }

  // Check subscription
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('videos_per_month, status, plan')
    .eq('coach_id', user.id)
    .single();

  if (!subscription || !['active','trialing'].includes(subscription.status)) {
    return NextResponse.json({ error: 'No active subscription. Please subscribe to generate videos.' }, { status: 403 });
  }

  // Check usage
  const { data: usageCount } = await supabase.rpc('get_current_month_usage', { p_coach_id: user.id });
  if ((usageCount || 0) >= subscription.videos_per_month) {
    return NextResponse.json({
      error: `Monthly limit of ${subscription.videos_per_month} videos reached. Upgrade your plan for more.`,
      limitReached: true,
    }, { status: 429 });
  }

  // Get avatar and exercise
  const [{ data: avatar }, { data: exercise }] = await Promise.all([
    supabase.from('avatars').select('*').eq('coach_id', user.id).single(),
    supabase.from('exercises').select('*').eq('id', body.exerciseId).single(),
  ]);

  if (!exercise) return NextResponse.json({ error: 'Exercise not found' }, { status: 404 });

  // Get branding
  const { data: branding } = await supabase
    .from('branding_settings')
    .select('primary_color')
    .eq('coach_id', user.id)
    .single();

  // Create job
  const { data: job, error: jobError } = await supabase
    .from('generation_jobs')
    .insert({
      coach_id:             user.id,
      avatar_id:            avatar?.id || null,
      exercise_id:          body.exerciseId,
      status:               'queued',
      camera_angle:         body.cameraAngle || 'front_45',
      orientation:          body.orientation || 'vertical',
      logo_enabled:         body.logoEnabled ?? true,
      text_overlay_enabled: body.textOverlayEnabled ?? true,
      brand_color:          body.brandColor || branding?.primary_color || null,
      provider:             process.env.VIDEO_PROVIDER || 'mock',
      queued_at:            new Date().toISOString(),
    })
    .select()
    .single();

  if (jobError || !job) {
    console.error('Job creation failed:', jobError);
    return NextResponse.json({ error: 'Failed to create job' }, { status: 500 });
  }

  // Process async
  processJob({
    jobId: job.id,
    userId: user.id,
    avatarId: avatar?.id || null,
    providerAvatarId: avatar?.provider_avatar_id || 'mock',
    exercise,
    body,
    brandColor: body.brandColor || branding?.primary_color || null,
  });

  return NextResponse.json({ data: job }, { status: 201 });
}

async function processJob(params: {
  jobId: string;
  userId: string;
  avatarId: string | null;
  providerAvatarId: string;
  exercise: any;
  body: GenerateVideoFormData;
  brandColor: string | null;
}) {
  const { createAdminClient } = await import('@/lib/supabase/server');
  const supabase = createAdminClient();

  try {
    const provider = getVideoProvider();

    await supabase.from('generation_jobs').update({
      status:     'processing',
      started_at: new Date().toISOString(),
    }).eq('id', params.jobId);

    const result = await provider.createGenerationJob({
      coachId:             params.userId,
      avatarId:            params.avatarId || 'none',
      providerAvatarId:    params.providerAvatarId,
      exerciseName:        params.exercise.name,
      cameraAngle:         params.body.cameraAngle || 'front_45',
      orientation:         params.body.orientation || 'vertical',
      logoEnabled:         params.body.logoEnabled ?? true,
      textOverlayEnabled:  params.body.textOverlayEnabled ?? true,
      brandColor:          params.brandColor,
    });

    await supabase.from('generation_jobs').update({
      provider_job_id:   result.providerJobId,
      provider_metadata: result.metadata as any,
    }).eq('id', params.jobId);

    // For webhook-based providers (HeyGen/Synthesia), we stop here.
    // The webhook handler will complete the job.
    // For mock provider, we poll.
    if ((process.env.VIDEO_PROVIDER || 'mock') !== 'mock') {
      // Real provider — webhook will handle completion
      return;
    }

    // Mock: poll for completion
    let attempts = 0;
    const maxAttempts = 60;
    const poll = setInterval(async () => {
      attempts++;
      if (attempts > maxAttempts) {
        clearInterval(poll);
        await supabase.from('generation_jobs').update({ status: 'failed', error_message: 'Timeout' }).eq('id', params.jobId);
        return;
      }
      try {
        const status = await provider.getGenerationStatus(result.providerJobId);
        if (status.status === 'completed') {
          clearInterval(poll);
          await supabase.from('generation_jobs').update({
            status:       'completed',
            completed_at: new Date().toISOString(),
          }).eq('id', params.jobId);

          await supabase.from('generated_videos').insert({
            coach_id:         params.userId,
            job_id:           params.jobId,
            exercise_id:      params.exercise.id,
            title:            params.exercise.name,
            storage_url:      status.videoUrl || null,
            thumbnail_url:    status.thumbnailUrl || null,
            duration_seconds: status.durationSeconds || null,
            file_size:        status.fileSizeBytes || null,
            mime_type:        'video/mp4',
          });

          // Email notification
          const { data: profile } = await supabase.from('profiles').select('email,full_name').eq('id', params.userId).single();
          if (profile) {
            await enqueueEmail(supabase, {
              coachId:  params.userId,
              toEmail:  profile.email,
              template: 'video_ready',
              payload:  {
                name:     profile.full_name || 'Coach',
                exercise: params.exercise.name,
                url:      `${process.env.NEXT_PUBLIC_APP_URL}/library`,
              },
            });
          }
        } else if (status.status === 'failed') {
          clearInterval(poll);
          await supabase.from('generation_jobs').update({
            status: 'failed', error_message: status.error || 'Provider error',
          }).eq('id', params.jobId);
        }
      } catch (pollErr) {
        console.error('Job poll error:', pollErr);
      }
    }, 3000);

  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`Job ${params.jobId} failed:`, err);
    await supabase.from('generation_jobs').update({ status: 'failed', error_message: message }).eq('id', params.jobId);
  }
}

export async function GET(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page     = parseInt(searchParams.get('page')     || '1');
  const pageSize = parseInt(searchParams.get('pageSize') || '20');
  const status   = searchParams.get('status');

  let query = supabase
    .from('generation_jobs')
    .select('*, exercise:exercises(*), video:generated_videos(*)', { count: 'exact' })
    .eq('coach_id', user.id)
    .order('created_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);

  if (status) query = query.eq('status', status);

  const { data, error, count } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ data, count, page, pageSize });
}

// PATCH /api/jobs/:id — retry a failed job
export async function PATCH(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { jobId } = await req.json();
  if (!jobId) return NextResponse.json({ error: 'jobId required' }, { status: 400 });

  const { data: job } = await supabase
    .from('generation_jobs')
    .select('*, exercise:exercises(*)')
    .eq('id', jobId)
    .eq('coach_id', user.id)
    .single();

  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  if (job.status !== 'failed') return NextResponse.json({ error: 'Only failed jobs can be retried' }, { status: 400 });
  if (job.retry_count >= 3) return NextResponse.json({ error: 'Max retries reached' }, { status: 400 });

  await supabase.from('generation_jobs').update({
    status:      'queued',
    retry_count: job.retry_count + 1,
    error_message: null,
    started_at:  null,
    completed_at: null,
    provider_job_id: null,
  }).eq('id', jobId);

  const { data: avatar } = await supabase.from('avatars').select('*').eq('coach_id', user.id).single();

  processJob({
    jobId,
    userId: user.id,
    avatarId: avatar?.id || null,
    providerAvatarId: avatar?.provider_avatar_id || 'mock',
    exercise: job.exercise,
    body: {
      exerciseId:          job.exercise_id,
      cameraAngle:         job.camera_angle,
      orientation:         job.orientation,
      logoEnabled:         job.logo_enabled,
      textOverlayEnabled:  job.text_overlay_enabled,
    },
    brandColor: job.brand_color,
  });

  return NextResponse.json({ success: true });
}
