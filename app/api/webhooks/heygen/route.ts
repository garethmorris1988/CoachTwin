// ─────────────────────────────────────────────────────────────────
// HeyGen Webhook Handler
// Register URL in: app.heygen.com → Settings → Webhooks
// Events to subscribe: video.completed, video.failed,
//                      avatar.created, avatar.failed
// ─────────────────────────────────────────────────────────────────

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import crypto from 'crypto';
import { enqueueEmail } from '@/lib/email';

export const runtime = 'nodejs';

function verifySignature(body: string, sig: string | null, secret: string): boolean {
  if (!sig || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  // HeyGen sends: sha256=<hash>
  const provided = sig.startsWith('sha256=') ? sig.slice(7) : sig;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig  = req.headers.get('x-heygen-signature');
  const secret = process.env.HEYGEN_WEBHOOK_SECRET || '';

  if (secret && !verifySignature(body, sig, secret)) {
    console.error('[heygen webhook] Signature verification failed');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: any;
  try { event = JSON.parse(body); }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const supabase = createAdminClient();

  await supabase.from('webhooks').insert({
    provider:   'heygen',
    event_type: event.event_type || event.type,
    payload:    event,
  });

  const eventType = event.event_type || event.type;

  try {
    switch (eventType) {

      // ── Video completed ──────────────────────────────────────
      case 'video.completed':
      case 'VIDEO_COMPLETED': {
        const videoId    = event.data?.video_id || event.video_id;
        const videoUrl   = event.data?.video_url || event.video_url;
        const thumbUrl   = event.data?.thumbnail_url;
        const duration   = event.data?.duration;

        if (!videoId) break;

        const { data: job } = await supabase
          .from('generation_jobs')
          .select('*, exercise:exercises(name)')
          .eq('provider_job_id', videoId)
          .single();

        if (!job) { console.warn('[heygen] No job found for video_id:', videoId); break; }

        await supabase.from('generation_jobs').update({
          status:       'completed',
          completed_at: new Date().toISOString(),
        }).eq('id', job.id);

        await supabase.from('generated_videos').insert({
          coach_id:         job.coach_id,
          job_id:           job.id,
          exercise_id:      job.exercise_id,
          title:            (job.exercise as any)?.name || 'Exercise Demo',
          storage_url:      videoUrl,
          thumbnail_url:    thumbUrl,
          duration_seconds: duration ? Math.round(duration) : null,
          mime_type:        'video/mp4',
        });

        // Email notification
        const { data: profile } = await supabase.from('profiles').select('email,full_name').eq('id', job.coach_id).single();
        if (profile) {
          await enqueueEmail(supabase, {
            coachId:  job.coach_id,
            toEmail:  profile.email,
            template: 'video_ready',
            payload:  {
              name:     profile.full_name || 'Coach',
              exercise: (job.exercise as any)?.name || 'Exercise Demo',
              url:      `${process.env.NEXT_PUBLIC_APP_URL}/library`,
            },
          });
        }
        break;
      }

      // ── Video failed ──────────────────────────────────────────
      case 'video.failed':
      case 'VIDEO_FAILED': {
        const videoId = event.data?.video_id || event.video_id;
        const error   = event.data?.error || event.error || 'Provider error';
        if (!videoId) break;

        await supabase.from('generation_jobs')
          .update({ status: 'failed', error_message: error })
          .eq('provider_job_id', videoId);
        break;
      }

      // ── Avatar created ────────────────────────────────────────
      case 'avatar.created':
      case 'AVATAR_CREATED': {
        const avatarId = event.data?.avatar_id || event.avatar_id;
        if (!avatarId) break;

        await supabase.from('avatars').update({
          status:   'ready',
          ready_at: new Date().toISOString(),
        }).eq('provider_avatar_id', avatarId);

        const { data: avatar } = await supabase.from('avatars').select('coach_id').eq('provider_avatar_id', avatarId).single();
        if (avatar) {
          const { data: profile } = await supabase.from('profiles').select('email,full_name').eq('id', avatar.coach_id).single();
          if (profile) {
            await enqueueEmail(supabase, {
              coachId:  avatar.coach_id,
              toEmail:  profile.email,
              template: 'avatar_ready',
              payload:  { name: profile.full_name || 'Coach' },
            });
          }
        }
        break;
      }

      // ── Avatar failed ─────────────────────────────────────────
      case 'avatar.failed':
      case 'AVATAR_FAILED': {
        const avatarId = event.data?.avatar_id || event.avatar_id;
        const error    = event.data?.error || event.error || 'Processing failed';
        if (!avatarId) break;

        await supabase.from('avatars').update({
          status: 'failed', error_message: error,
        }).eq('provider_avatar_id', avatarId);
        break;
      }
    }

    await supabase.from('webhooks')
      .update({ processed: true })
      .eq('provider', 'heygen')
      .eq('event_type', eventType)
      .is('processed', false)
      .order('created_at', { ascending: false })
      .limit(1);

    return NextResponse.json({ received: true });

  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[heygen webhook] handler error:', err);
    await supabase.from('webhooks').update({ error: message })
      .eq('provider', 'heygen').is('processed', false)
      .order('created_at', { ascending: false }).limit(1);
    return NextResponse.json({ error: 'Handler error' }, { status: 500 });
  }
}
