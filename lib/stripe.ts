import Stripe from 'stripe';

// ─── Client ──────────────────────────────────────────────────────
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder', {
  apiVersion: '2024-06-20',
  typescript: true,
});

// ─── Plan config ─────────────────────────────────────────────────
export const PLAN_PRICE_MAP: Record<string, string> = {
  starter: process.env.STRIPE_STARTER_PRICE_ID || '',
  pro:     process.env.STRIPE_PRO_PRICE_ID     || '',
  agency:  process.env.STRIPE_AGENCY_PRICE_ID  || '',
};

export const PLAN_LIMITS: Record<string, { videos: number; avatars: number; label: string }> = {
  starter: { videos: 25,  avatars: 1,         label: 'Starter' },
  pro:     { videos: 100, avatars: 3,         label: 'Pro' },
  agency:  { videos: 500, avatars: Infinity,  label: 'Agency' },
};

// ─── Checkout ────────────────────────────────────────────────────
export async function createCheckoutSession({
  coachId,
  email,
  plan,
  returnUrl,
  existingCustomerId,
}: {
  coachId: string;
  email: string;
  plan: string;
  returnUrl: string;
  existingCustomerId?: string | null;
}) {
  const priceId = PLAN_PRICE_MAP[plan];
  if (!priceId) throw new Error(`No price ID configured for plan: ${plan}. Set STRIPE_${plan.toUpperCase()}_PRICE_ID`);

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: { coachId, plan },
    success_url: `${returnUrl}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:  `${returnUrl}?checkout=cancelled`,
    subscription_data: {
      trial_period_days: 14,
      metadata: { coachId, plan },
    },
    allow_promotion_codes: true,
  };

  if (existingCustomerId) {
    params.customer = existingCustomerId;
  } else {
    params.customer_email = email;
  }

  return stripe.checkout.sessions.create(params);
}

// ─── Billing portal ──────────────────────────────────────────────
export async function createPortalSession({
  stripeCustomerId,
  returnUrl,
}: {
  stripeCustomerId: string;
  returnUrl: string;
}) {
  return stripe.billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: returnUrl,
  });
}

// ─── Helpers ─────────────────────────────────────────────────────
export function isStripeConfigured(): boolean {
  return !!(
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_SECRET_KEY !== 'sk_test_placeholder' &&
    process.env.STRIPE_STARTER_PRICE_ID &&
    process.env.STRIPE_PRO_PRICE_ID &&
    process.env.STRIPE_AGENCY_PRICE_ID
  );
}

export function planFromPriceId(priceId: string): string {
  for (const [plan, pid] of Object.entries(PLAN_PRICE_MAP)) {
    if (pid === priceId) return plan;
  }
  return 'pro';
}
