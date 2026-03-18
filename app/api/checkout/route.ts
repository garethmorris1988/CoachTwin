import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createCheckoutSession, isStripeConfigured } from '@/lib/stripe';

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { plan } = await req.json();
  if (!['starter','pro','agency'].includes(plan)) {
    return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
  }

  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: 'Stripe not configured. Set STRIPE_SECRET_KEY and price IDs in .env.local', configured: false },
      { status: 503 }
    );
  }

  try {
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('coach_id', user.id)
      .single();

    const returnUrl = `${process.env.NEXT_PUBLIC_APP_URL}/account`;
    const session = await createCheckoutSession({
      coachId: user.id,
      email:   user.email!,
      plan,
      returnUrl,
      existingCustomerId: subscription?.stripe_customer_id,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Stripe error';
    console.error('Checkout error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
