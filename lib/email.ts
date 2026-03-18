// ─────────────────────────────────────────────────────────────────
// Email Service — powered by Resend
// https://resend.com/docs
// ─────────────────────────────────────────────────────────────────

import type { SupabaseClient } from '@supabase/supabase-js';

const RESEND_API = 'https://api.resend.com';

export interface EmailPayload {
  coachId:  string;
  toEmail:  string;
  template: EmailTemplate;
  payload:  Record<string, string | number | boolean>;
}

export type EmailTemplate =
  | 'welcome'
  | 'subscription_started'
  | 'subscription_cancelled'
  | 'trial_ending'
  | 'payment_failed'
  | 'avatar_ready'
  | 'video_ready';

// Queue an email for async sending (written to DB, picked up by /api/email/send)
export async function enqueueEmail(
  supabase: SupabaseClient,
  params: EmailPayload
): Promise<void> {
  await supabase.from('email_queue').insert({
    coach_id: params.coachId,
    to_email: params.toEmail,
    template: params.template,
    payload:  params.payload,
    status:   'pending',
  });
}

// Send immediately (used by the background worker)
export async function sendEmail(params: {
  to:       string;
  subject:  string;
  html:     string;
  text?:    string;
}): Promise<{ id: string } | null> {
  const apiKey = process.env.RESEND_API_KEY;

  // Skip in dev if EMAIL_SKIP_SEND=true
  if (!apiKey || process.env.EMAIL_SKIP_SEND === 'true') {
    console.log(`[email SKIP] To: ${params.to} | Subject: ${params.subject}`);
    return { id: 'skipped' };
  }

  const from = process.env.EMAIL_FROM || 'CoachTwin <hello@coachtwin.app>';

  const res = await fetch(`${RESEND_API}/emails`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({
      from,
      to:      [params.to],
      subject: params.subject,
      html:    params.html,
      text:    params.text,
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Resend error ${res.status}: ${error}`);
  }

  return res.json();
}

// ─── Template renderer ───────────────────────────────────────────

export function renderEmail(
  template: EmailTemplate,
  payload: Record<string, any>
): { subject: string; html: string; text: string } {
  const base = (content: string) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width">
      <style>
        body { margin:0; padding:0; background:#f4f4f5; font-family:'DM Sans',-apple-system,sans-serif; }
        .wrap { max-width:520px; margin:40px auto; background:#fff; border-radius:12px; overflow:hidden; border:1px solid #e4e4e7; }
        .header { background:#0a0a0b; padding:28px 32px; }
        .logo { display:inline-flex; align-items:center; gap:8px; }
        .logo-mark { width:32px; height:32px; background:#d4f53c; border-radius:8px; display:inline-flex; align-items:center; justify-content:center; font-size:16px; }
        .logo-text { color:#f0f0f4; font-weight:700; font-size:16px; }
        .body { padding:32px; }
        .body p { color:#3f3f46; font-size:15px; line-height:1.7; margin:0 0 16px; }
        .body h2 { color:#18181b; font-size:22px; font-weight:700; margin:0 0 16px; }
        .cta { display:inline-block; background:#d4f53c; color:#0a0a0b; font-weight:600; font-size:15px; padding:12px 24px; border-radius:8px; text-decoration:none; margin:8px 0 24px; }
        .footer { padding:20px 32px; border-top:1px solid #f4f4f5; }
        .footer p { color:#a1a1aa; font-size:12px; margin:0; }
      </style>
    </head>
    <body>
      <div class="wrap">
        <div class="header">
          <div class="logo">
            <div class="logo-mark">⚡</div>
            <span class="logo-text">CoachTwin</span>
          </div>
        </div>
        <div class="body">${content}</div>
        <div class="footer"><p>© 2025 CoachTwin · <a href="${process.env.NEXT_PUBLIC_APP_URL}/account" style="color:#a1a1aa">Manage preferences</a></p></div>
      </div>
    </body>
    </html>`;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://coachtwin.app';

  const templates: Record<EmailTemplate, { subject: string; html: string; text: string }> = {

    welcome: {
      subject: 'Welcome to CoachTwin ⚡',
      html: base(`
        <h2>Welcome, ${payload.name}! 👋</h2>
        <p>You're in. Your 14-day free trial has started — no credit card required yet.</p>
        <p>Next step: upload your coaching footage to create your AI avatar.</p>
        <a href="${appUrl}/avatar" class="cta">Set up my avatar →</a>
        <p>It takes about 5 minutes to upload and 2–4 hours to train. After that, you can generate unlimited exercise demos.</p>
        <p>Questions? Reply to this email anytime.</p>`),
      text: `Welcome, ${payload.name}! Your 14-day trial has started. Upload your footage: ${appUrl}/avatar`,
    },

    subscription_started: {
      subject: `You're now on CoachTwin ${payload.plan} 🎉`,
      html: base(`
        <h2>Subscription activated!</h2>
        <p>Hey ${payload.name}, your <strong>${payload.plan}</strong> plan is now live.</p>
        <p>You can now generate up to <strong>${payload.videos || '100'} videos per month</strong>.</p>
        <a href="${appUrl}/generate" class="cta">Generate a video →</a>
        <p>Manage your billing anytime from your account settings.</p>`),
      text: `Subscription activated! Plan: ${payload.plan}. Generate videos: ${appUrl}/generate`,
    },

    subscription_cancelled: {
      subject: 'Your CoachTwin subscription has been cancelled',
      html: base(`
        <h2>Subscription cancelled</h2>
        <p>Hi ${payload.name}, your subscription has been cancelled.</p>
        <p>You'll retain access until the end of your current billing period.</p>
        <p>Changed your mind?</p>
        <a href="${appUrl}/account" class="cta">Reactivate subscription →</a>`),
      text: `Subscription cancelled. Reactivate: ${appUrl}/account`,
    },

    trial_ending: {
      subject: `Your free trial ends in ${payload.days} day${payload.days === 1 ? '' : 's'}`,
      html: base(`
        <h2>Trial ending soon ⏰</h2>
        <p>Hey ${payload.name}, your free trial ends in <strong>${payload.days} day${payload.days === 1 ? '' : 's'}</strong>.</p>
        <p>Add a payment method to keep generating videos without interruption.</p>
        <a href="${appUrl}/account" class="cta">Add payment method →</a>
        <p>No action needed if you don't want to continue — your account will downgrade automatically.</p>`),
      text: `Trial ending in ${payload.days} days. Add payment: ${appUrl}/account`,
    },

    payment_failed: {
      subject: 'Action required: Payment failed',
      html: base(`
        <h2>Payment failed</h2>
        <p>Hi ${payload.name}, we couldn't process your payment of <strong>$${payload.amount}</strong>.</p>
        <p>Please update your payment method to avoid service interruption.</p>
        <a href="${appUrl}/account" class="cta">Update payment method →</a>
        <p>We'll retry automatically. If payment fails again, your account will be paused.</p>`),
      text: `Payment failed. Update payment: ${appUrl}/account`,
    },

    avatar_ready: {
      subject: 'Your AI avatar is ready! 🎉',
      html: base(`
        <h2>Your avatar is ready! ⚡</h2>
        <p>Hey ${payload.name}, great news — your AI avatar has been trained and is ready to use.</p>
        <p>You can now generate professional exercise demonstration videos with your face and coaching style.</p>
        <a href="${appUrl}/generate" class="cta">Generate my first video →</a>
        <p>Videos take about 2–5 minutes to generate. Head to your library to view them when done.</p>`),
      text: `Your avatar is ready! Generate videos: ${appUrl}/generate`,
    },

    video_ready: {
      subject: `Your ${payload.exercise} video is ready`,
      html: base(`
        <h2>Video ready: ${payload.exercise} 🎬</h2>
        <p>Hey ${payload.name}, your <strong>${payload.exercise}</strong> demonstration video has been generated.</p>
        <a href="${payload.url || appUrl + '/library'}" class="cta">View in library →</a>
        <p>Download it, copy the embed link, or generate another exercise demo.</p>`),
      text: `${payload.exercise} video ready. View: ${payload.url || appUrl + '/library'}`,
    },
  };

  return templates[template] || templates.welcome;
}
