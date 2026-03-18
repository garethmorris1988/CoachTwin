// ─────────────────────────────────────────────────────────────────
// Synthesia Webhook Handler
// Register URL in: app.synthesia.io → Settings → Webhooks
// ─────────────────────────────────────────────────────────────────

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import crypto from 'crypto';
import { enqueueEmail } from '@/lib/email';

export const runtime = 'nodejs';

function verifySignature(body: string, sig: string | null, secret: string): boolean {
  if (!sig || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig  = req.headers.get('x-synthesia-signature');
  const secret = process.env.SYNTHESIA_WEBHOOK_SECRET || '';

  if (secret && !verifySignature(body, sig, secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: any;
  try { event = JSON.parse(body); }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const supabase = createAdminClient();

  await supabase.from('webhooks').insert({
    provider:   'synthesia',
    event_type: event.event,
    payload:    event,
  });

  try {
    switch (event.event) {

      case 'video.complete': {
        const videoId = event.id;
        if (!videoId) break;

        const { data: job } = await supabase
          .from('generation_jobs')
          .select('*, exercise:exercises(name)')
          .eq('provider_job_id', videoId)
          .single();

        if (!job) break;

        await supabase.from('generation_jobs').update({
          status: 'completed', completed_at: new Date().toISOString(),
        }).eq('id', job.id);

        await supabase.from('generated_videos').insert({
          coach_id:         job.coach_id,
          job_id:           job.id,
          exercise_id:      job.exercise_id,
          title:            (job.exercise as any)?.name || 'Exercise Demo',
          storage_url:      event.download,
          thumbnail_url:    event.thumbnail,
          duration_seconds: event.duration ? Math.round(event.duration) : null,
          mime_type:        'video/mp4',
        });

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

      case 'video.failed': {
        const videoId = event.id;
        if (!videoId) break;
        await supabase.from('generation_jobs')
          .update({ status: 'failed', error_message: event.errorMessage || 'Synthesia error' })
          .eq('provider_job_id', videoId);
        break;
      }

      case 'personal_avatar.complete': {
        const avatarId = event.id;
        if (!avatarId) break;
        await supabase.from('avatars').update({ status: 'ready', ready_at: new Date().toISOString() })
          .eq('provider_avatar_id', avatarId);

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

      case 'personal_avatar.failed': {
        const avatarId = event.id;
        if (!avatarId) break;
        await supabase.from('avatars')
          .update({ status: 'failed', error_message: event.errorMessage || 'Processing failed' })
          .eq('provider_avatar_id', avatarId);
        break;
      }
    }

    await supabase.from('webhooks').update({ processed: true })
      .eq('provider', 'synthesia').is('processed', false)
      .order('created_at', { ascending: false }).limit(1);

    return NextResponse.json({ received: true });

  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[synthesia webhook] error:', err);
    await supabase.from('webhooks').update({ error: message })
      .eq('provider', 'synthesia').is('processed', false)
      .order('created_at', { ascending: false }).limit(1);
    return NextResponse.json({ error: 'Handler error' }, { status: 500 });
  }
}
