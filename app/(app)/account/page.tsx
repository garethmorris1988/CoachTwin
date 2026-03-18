'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { TopBar } from '@/components/layout/AppShell';
import { Card, Button, Badge, Input, Progress, Modal } from '@/components/ui';
import { useAppContext } from '@/components/providers/AppProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { createClient } from '@/lib/supabase/client';

const PLANS = [
  { id: 'starter', name: 'Starter', price: 49,  videos: 25,  description: 'Perfect for solo coaches' },
  { id: 'pro',     name: 'Pro',     price: 99,  videos: 100, description: 'For active coaches' },
  { id: 'agency',  name: 'Agency',  price: 249, videos: 500, description: 'For coaching businesses' },
] as const;

function AccountPageInner() {
  const { profile, subscription, refreshProfile } = useAppContext();
  const { toast }    = useToast();
  const searchParams = useSearchParams();
  const supabase     = createClient();

  const [name, setName]               = useState(profile?.full_name ?? '');
  const [bio, setBio]                 = useState(profile?.bio ?? '');
  const [instagram, setInstagram]     = useState(profile?.instagram_handle ?? '');
  const [savingProfile, setSaving]    = useState(false);
  const [changingPlan, setChangePlan] = useState(false);
  const [checkoutLoading, setCheckout] = useState<string | null>(null);
  const [portalLoading, setPortal]    = useState(false);
  const [usage, setUsage]             = useState<number | null>(null);

  // ── Sync form with context ────────────────────────────────────
  useEffect(() => {
    setName(profile?.full_name ?? '');
    setBio(profile?.bio ?? '');
    setInstagram(profile?.instagram_handle ?? '');
  }, [profile]);

  // ── Load usage ────────────────────────────────────────────────
  useEffect(() => {
    if (!profile) return;
    supabase
      .rpc('get_current_month_usage', { p_coach_id: profile.id })
      .then(({ data }) => setUsage(data ?? 0));
  }, [profile]);

  // ── Handle checkout return ────────────────────────────────────
  useEffect(() => {
    const checkout = searchParams.get('checkout');
    if (checkout === 'success') {
      toast({ title: 'Subscription activated!', description: 'Your plan is now live.', variant: 'success' });
      // Remove query param
      window.history.replaceState({}, '', '/account');
    } else if (checkout === 'cancelled') {
      toast({ description: 'Checkout cancelled — no charge made.', variant: 'default' });
      window.history.replaceState({}, '', '/account');
    }
  }, [searchParams]);

  // ── Save profile ──────────────────────────────────────────────
  const saveProfile = async () => {
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      full_name:        name.trim() || null,
      bio:              bio.trim() || null,
      instagram_handle: instagram.trim().replace(/^@/, '') || null,
    }).eq('id', profile!.id);

    if (error) {
      toast({ title: 'Save failed', description: error.message, variant: 'error' });
    } else {
      await refreshProfile();
      toast({ description: 'Profile saved', variant: 'success' });
    }
    setSaving(false);
  };

  // ── Stripe checkout ───────────────────────────────────────────
  const checkout = async (planId: string) => {
    setCheckout(planId);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planId }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.configured === false) {
          toast({
            title: 'Stripe not configured',
            description: 'Set STRIPE_SECRET_KEY and price IDs in .env.local to enable billing.',
            variant: 'error',
          });
          return;
        }
        throw new Error(data.error || 'Checkout failed');
      }

      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      toast({
        title: 'Checkout error',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setCheckout(null);
      setChangePlan(false);
    }
  };

  // ── Stripe billing portal ─────────────────────────────────────
  const openPortal = async () => {
    setPortal(true);
    try {
      const res = await fetch('/api/portal', { method: 'POST' });
      const data = await res.json();

      if (!res.ok) {
        if (data.configured === false) {
          toast({ description: 'Stripe not configured yet.', variant: 'error' });
          return;
        }
        throw new Error(data.error || 'Portal unavailable');
      }

      if (data.url) window.open(data.url, '_blank');
    } catch (err) {
      toast({
        title: 'Portal error',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setPortal(false);
    }
  };

  // ── Derived ───────────────────────────────────────────────────
  const currentPlanId = subscription?.plan ?? 'pro';
  const currentPlan   = PLANS.find(p => p.id === currentPlanId) ?? PLANS[1];
  const limit         = subscription?.videos_per_month ?? currentPlan.videos;
  const usageNum      = usage ?? 0;
  const usagePct      = limit > 0 ? (usageNum / limit) * 100 : 0;
  const isActive      = ['active', 'trialing'].includes(subscription?.status ?? '');

  const statusBadge: Record<string, 'green' | 'orange' | 'red' | 'default'> = {
    active:    'green',
    trialing:  'green',
    past_due:  'red',
    cancelled: 'red',
    inactive:  'default',
  };

  const trialDaysLeft = subscription?.trial_end
    ? Math.max(0, Math.ceil((new Date(subscription.trial_end).getTime() - Date.now()) / 86400000))
    : null;

  return (
    <>
      <TopBar title="Account & Billing" />
      <div className="p-8 max-w-2xl flex flex-col gap-6">

        {/* ── Trial notice ─────────────────────────────────────── */}
        {subscription?.status === 'trialing' && trialDaysLeft !== null && (
          <Card className="p-5 bg-[rgb(var(--accent))]/5 border-[rgb(var(--accent))]/20">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm">Free trial — {trialDaysLeft} day{trialDaysLeft !== 1 ? 's' : ''} left</p>
                <p className="text-xs text-[rgb(var(--text2))] mt-0.5">
                  Add a payment method to keep your subscription after the trial ends.
                </p>
              </div>
              <Button size="sm" onClick={openPortal} loading={portalLoading}>Add card</Button>
            </div>
          </Card>
        )}

        {/* ── Past due notice ───────────────────────────────────── */}
        {subscription?.status === 'past_due' && (
          <Card className="p-5 bg-red-500/5 border-red-500/20">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-red-400">Payment failed</p>
                <p className="text-xs text-[rgb(var(--text2))] mt-0.5">
                  Update your payment method to keep your account active.
                </p>
              </div>
              <Button size="sm" variant="danger" onClick={openPortal} loading={portalLoading}>Update card</Button>
            </div>
          </Card>
        )}

        {/* ── Profile ──────────────────────────────────────────── */}
        <Card className="p-7">
          <h3 className="font-semibold mb-5">Profile</h3>
          <div className="grid grid-cols-2 gap-4 mb-5">
            <Input
              label="Full name"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your name"
            />
            <Input
              label="Email"
              value={profile?.email ?? ''}
              readOnly
              hint="Contact support to change"
            />
          </div>
          <div className="grid grid-cols-2 gap-4 mb-5">
            <div>
              <label className="block text-xs text-[rgb(var(--text2))] mb-1.5">Bio</label>
              <textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="A short bio about your coaching"
                rows={3}
                className="w-full bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-xl px-4 py-2.5 text-sm text-[rgb(var(--text))] outline-none focus:border-[rgb(var(--accent))]/50 placeholder:text-[rgb(var(--text3))] resize-none"
              />
            </div>
            <Input
              label="Instagram handle"
              value={instagram}
              onChange={e => setInstagram(e.target.value)}
              placeholder="@yourhandle"
            />
          </div>
          <Button onClick={saveProfile} loading={savingProfile} size="sm">Save changes</Button>
        </Card>

        {/* ── Plan & usage ─────────────────────────────────────── */}
        <Card className="p-7">
          <div className="flex justify-between items-center mb-5">
            <h3 className="font-semibold">Plan & usage</h3>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setChangePlan(true)}>
                Change plan
              </Button>
              {subscription?.stripe_customer_id && (
                <Button size="sm" variant="secondary" onClick={openPortal} loading={portalLoading}>
                  Billing portal
                </Button>
              )}
            </div>
          </div>

          <div className="flex gap-6 flex-wrap mb-5">
            {/* Plan info */}
            <div className="flex-1 min-w-[180px]">
              <div className="flex items-center gap-2.5 mb-1 flex-wrap">
                <span className="text-2xl font-bold">{currentPlan.name}</span>
                <Badge variant={statusBadge[subscription?.status ?? 'inactive']}>
                  {subscription?.status ?? 'inactive'}
                </Badge>
              </div>
              <p className="text-sm text-[rgb(var(--text2))]">{limit} videos/month</p>
              <p className="text-2xl font-bold mt-2">
                ${currentPlan.price}
                <span className="text-sm font-normal text-[rgb(var(--text3))]">/mo</span>
              </p>
              {subscription?.current_period_end && (
                <p className="text-xs text-[rgb(var(--text3))] mt-1">
                  {subscription.cancel_at_period_end ? 'Cancels' : 'Renews'}{' '}
                  {new Date(subscription.current_period_end).toLocaleDateString('en-US', {
                    month: 'long', day: 'numeric', year: 'numeric',
                  })}
                </p>
              )}
            </div>

            {/* Usage */}
            <div className="flex-1 min-w-[180px]">
              <p className="text-xs text-[rgb(var(--text3))] mb-2">This month's usage</p>
              <p className="text-3xl font-bold mb-1">
                {usage === null ? '…' : usageNum}
                <span className="text-base font-normal text-[rgb(var(--text3))]"> / {limit}</span>
              </p>
              <Progress
                value={usageNum}
                max={limit}
                color={usagePct > 90 ? '#f87171' : usagePct > 70 ? '#fb923c' : undefined}
              />
              <p className="text-xs text-[rgb(var(--text3))] mt-1.5">{limit - usageNum} credits remaining</p>
            </div>
          </div>

          {subscription?.cancel_at_period_end && (
            <div className="p-4 bg-orange-500/5 border border-orange-500/20 rounded-xl mb-4">
              <p className="text-sm text-orange-400 font-medium">Subscription scheduled for cancellation</p>
              <p className="text-xs text-[rgb(var(--text2))] mt-1">
                Your account will be downgraded after{' '}
                {new Date(subscription.current_period_end!).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.
                Reactivate via the billing portal.
              </p>
            </div>
          )}

          <div className="flex gap-2 flex-wrap border-t border-[rgb(var(--border))] pt-4">
            {subscription?.stripe_customer_id && (
              <>
                <Button size="sm" variant="secondary" onClick={openPortal} loading={portalLoading}>
                  Manage billing
                </Button>
                <Button size="sm" variant="secondary" onClick={openPortal} loading={portalLoading}>
                  View invoices
                </Button>
              </>
            )}
            {!subscription?.stripe_customer_id && (
              <Button size="sm" onClick={() => setChangePlan(true)}>
                Add payment method
              </Button>
            )}
          </div>
        </Card>

        {/* ── Danger zone ───────────────────────────────────────── */}
        <Card className="p-7">
          <h3 className="font-semibold mb-1">Danger zone</h3>
          <p className="text-sm text-[rgb(var(--text2))] mb-4">These actions are permanent and cannot be undone.</p>
          <Button
            variant="danger"
            size="sm"
            onClick={() => toast({
              title: 'Account deletion',
              description: 'Email support@coachtwin.app to delete your account and all data.',
              variant: 'error',
            })}
          >
            Delete account
          </Button>
        </Card>

      </div>

      {/* ── Plan change modal ─────────────────────────────────────── */}
      {changingPlan && (
        <Modal title="Change plan" onClose={() => setChangePlan(false)}>
          <p className="text-sm text-[rgb(var(--text2))] mb-5">
            All plans include a 14-day free trial. Cancel anytime.
          </p>
          <div className="flex flex-col gap-3">
            {PLANS.map(p => {
              const isCurrent = p.id === currentPlanId;
              return (
                <div
                  key={p.id}
                  className={`border rounded-xl p-4 flex items-center justify-between gap-4 transition-colors ${
                    isCurrent
                      ? 'border-[rgb(var(--accent))] bg-[rgb(var(--accent))]/5'
                      : 'border-[rgb(var(--border))] bg-[rgb(var(--surface2))]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-semibold">{p.name}</span>
                      {isCurrent && <Badge variant="accent">Current</Badge>}
                    </div>
                    <p className="text-sm text-[rgb(var(--text2))]">
                      {p.videos} videos/month · ${p.price}/mo
                    </p>
                    <p className="text-xs text-[rgb(var(--text3))] mt-0.5">{p.description}</p>
                  </div>
                  {!isCurrent && (
                    <Button
                      size="sm"
                      onClick={() => checkout(p.id)}
                      loading={checkoutLoading === p.id}
                      disabled={checkoutLoading !== null}
                    >
                      {subscription?.stripe_customer_id ? 'Switch' : 'Subscribe'}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-[rgb(var(--text3))] mt-4 text-center">
            You'll be redirected to Stripe to complete payment securely.
          </p>
        </Modal>
      )}
    </>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="p-8" />}>
      <AccountPageInner />
    </Suspense>
  );
}