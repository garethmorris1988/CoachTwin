import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { sendEmail, renderEmail, type EmailTemplate } from '@/lib/email';

export const runtime = 'nodejs';
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return req.headers.get('authorization') === `Bearer ${secret}`;
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createAdminClient();
  const { data: pending, error } = await supabase
    .from('email_queue')
    .select('*')
    .eq('status', 'pending')
    .lt('attempts', 3)
    .order('created_at', { ascending: true })
    .limit(10);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!pending?.length) return NextResponse.json({ processed: 0, sent: 0, failed: 0 });

  let sent = 0, failed = 0;
  for (const item of pending) {
    await supabase.from('email_queue').update({ attempts: item.attempts + 1 }).eq('id', item.id);
    try {
      const { subject, html, text } = renderEmail(item.template as EmailTemplate, item.payload || {});
      await sendEmail({ to: item.to_email, subject, html, text });
      await supabase.from('email_queue').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', item.id);
      sent++;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown';
      const newAttempts = item.attempts + 1;
      await supabase.from('email_queue').update({ status: newAttempts >= 3 ? 'failed' : 'pending', error: message }).eq('id', item.id);
      failed++;
    }
  }
  return NextResponse.json({ processed: pending.length, sent, failed });
}
