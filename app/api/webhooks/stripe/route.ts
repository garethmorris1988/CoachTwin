import { NextRequest, NextResponse } from 'next/server';
import { stripe, PLAN_LIMITS, planFromPriceId } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/server';
import Stripe from 'stripe';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig  = req.headers.get('stripe-signature');

  if (!sig) return NextResponse.json({ error: 'No signature' }, { status: 400 });
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.warn('STRIPE_WEBHOOK_SECRET not set — skipping signature verification');
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || 'whsec_placeholder'
    );
  } catch (err) {
    console.error('Webhook signature failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Log every event
  await supabase.from('webhooks').insert({
    provider: 'stripe',
    event_type: event.type,
    payload: event as any,
  });

  try {
    switch (event.type) {

      // ── New subscription created via checkout ─────────────────
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== 'subscription') break;

        const coachId    = session.metadata?.coachId;
        const planName   = session.metadata?.plan || 'pro';
        const customerId = session.customer as string;
        const subId      = session.subscription as string;

        if (!coachId) { console.error('checkout.session.completed missing coachId'); break; }

        const subscription = await stripe.subscriptions.retrieve(subId);
        const limits = PLAN_LIMITS[planName] || PLAN_LIMITS.pro;

        await supabase.from('subscriptions').upsert({
          coach_id:               coachId,
          stripe_customer_id:     customerId,
          stripe_subscription_id: subscription.id,
          plan:                   planName as any,
          status:                 subscription.status as any,
          videos_per_month:       limits.videos,
          current_period_start:   new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end:     new Date(subscription.current_period_end * 1000).toISOString(),
          trial_end:              subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
          cancel_at_period_end:   subscription.cancel_at_period_end,
        }, { onConflict: 'coach_id' });

        // Queue welcome email
        const { data: profile } = await supabase.from('profiles').select('email,full_name').eq('id', coachId).single();
        if (profile) {
          await supabase.from('email_queue').insert({
            coach_id: coachId,
            to_email: profile.email,
            template: 'subscription_started',
            payload: { name: profile.full_name || 'Coach', plan: planName },
          });
        }
        break;
      }

      // ── Subscription changed (upgrade / downgrade / cancel) ───
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        const planName = sub.metadata?.plan
          || planFromPriceId(sub.items.data[0]?.price?.id || '')
          || 'pro';
        const limits = PLAN_LIMITS[planName] || PLAN_LIMITS.pro;

        await supabase.from('subscriptions').update({
          plan:                   planName as any,
          status:                 sub.status as any,
          videos_per_month:       limits.videos,
          cancel_at_period_end:   sub.cancel_at_period_end,
          current_period_start:   new Date(sub.current_period_start * 1000).toISOString(),
          current_period_end:     new Date(sub.current_period_end  * 1000).toISOString(),
          trial_end:              sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
        }).eq('stripe_subscription_id', sub.id);
        break;
      }

      // ── Subscription cancelled ────────────────────────────────
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        await supabase.from('subscriptions').update({
          status: 'cancelled',
          cancel_at_period_end: false,
        }).eq('stripe_subscription_id', sub.id);

        // Queue cancellation email
        const { data: dbSub } = await supabase.from('subscriptions')
          .select('coach_id, profiles(email,full_name)')
          .eq('stripe_subscription_id', sub.id)
          .single() as any;

        if (dbSub?.coach_id) {
          await supabase.from('email_queue').insert({
            coach_id: dbSub.coach_id,
            to_email: dbSub.profiles?.email,
            template: 'subscription_cancelled',
            payload:  { name: dbSub.profiles?.full_name || 'Coach' },
          });
        }
        break;
      }

      // ── Payment failed ────────────────────────────────────────
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        if (!invoice.subscription) break;

        await supabase.from('subscriptions').update({ status: 'past_due' })
          .eq('stripe_subscription_id', invoice.subscription as string);

        // Queue dunning email
        const { data: dbSub } = await supabase.from('subscriptions')
          .select('coach_id, profiles(email,full_name)')
          .eq('stripe_subscription_id', invoice.subscription as string)
          .single() as any;

        if (dbSub?.coach_id) {
          await supabase.from('email_queue').insert({
            coach_id: dbSub.coach_id,
            to_email: dbSub.profiles?.email,
            template: 'payment_failed',
            payload:  { name: dbSub.profiles?.full_name || 'Coach', amount: (invoice.amount_due / 100).toFixed(2) },
          });
        }
        break;
      }

      // ── Trial ending soon ─────────────────────────────────────
      case 'customer.subscription.trial_will_end': {
        const sub = event.data.object as Stripe.Subscription;
        const { data: dbSub } = await supabase.from('subscriptions')
          .select('coach_id, profiles(email,full_name)')
          .eq('stripe_subscription_id', sub.id)
          .single() as any;

        if (dbSub?.coach_id) {
          await supabase.from('email_queue').insert({
            coach_id: dbSub.coach_id,
            to_email: dbSub.profiles?.email,
            template: 'trial_ending',
            payload:  { name: dbSub.profiles?.full_name || 'Coach', days: 3 },
          });
        }
        break;
      }

      // ── Invoice paid — record usage period ───────────────────
      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice;
        if (!invoice.subscription) break;
        // Reset would happen naturally as usage is counted per month
        // but we can mark the period renewal
        await supabase.from('subscriptions').update({
          status: 'active',
          current_period_start: invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : undefined,
          current_period_end:   invoice.period_end   ? new Date(invoice.period_end   * 1000).toISOString() : undefined,
        }).eq('stripe_subscription_id', invoice.subscription as string);
        break;
      }
    }

    // Mark processed
    await supabase.from('webhooks')
      .update({ processed: true })
      .eq('provider', 'stripe')
      .eq('event_type', event.type)
      .is('processed', false)
      .order('created_at', { ascending: false })
      .limit(1);

    return NextResponse.json({ received: true });

  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`Webhook handler error [${event.type}]:`, err);
    await supabase.from('webhooks')
      .update({ error: message })
      .eq('provider', 'stripe')
      .eq('event_type', event.type)
      .is('processed', false)
      .order('created_at', { ascending: false })
      .limit(1);
    return NextResponse.json({ error: 'Handler error' }, { status: 500 });
  }
}
