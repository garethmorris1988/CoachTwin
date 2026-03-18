'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button, Input, Card } from '@/components/ui';
import { useToast } from '@/components/providers/ToastProvider';

function LoginForm() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [authError, setAuthError] = useState('');
  const router       = useRouter();
  const searchParams = useSearchParams();
  const supabase     = createClient();
  const { toast }    = useToast();

  const redirectTo = searchParams.get('redirectTo') || '/dashboard';

  // Show error from callback (e.g. email link expired)
  useEffect(() => {
    const error = searchParams.get('error');
    if (error) setAuthError(decodeURIComponent(error));
  }, [searchParams]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setAuthError(
        error.message === 'Invalid login credentials'
          ? 'Incorrect email or password. Please try again.'
          : error.message
      );
      setLoading(false);
      return;
    }

    // Check onboarding status to route correctly
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    const { data: profile } = await supabase
      .from('profiles')
      .select('onboarding_complete')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.onboarding_complete) {
      router.push('/onboarding');
    } else {
      router.push(redirectTo.startsWith('/') ? redirectTo : '/dashboard');
    }
  };

  return (
    <div className="w-full max-w-sm">
      <div className="text-center mb-8">
        <Link href="/" className="inline-flex items-center justify-center w-10 h-10 bg-[rgb(var(--accent))] rounded-xl text-black font-bold text-lg mb-4 no-underline">
          ⚡
        </Link>
        <h1 className="text-2xl font-bold mb-1.5">Welcome back</h1>
        <p className="text-sm text-[rgb(var(--text2))]">Sign in to your CoachTwin account</p>
      </div>

      <Card className="p-8">
        <form onSubmit={submit} className="flex flex-col gap-5">
          {authError && (
            <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl">
              <p className="text-sm text-red-400">{authError}</p>
            </div>
          )}
          <Input
            label="Email address"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            autoComplete="current-password"
          />
          <Button type="submit" loading={loading} disabled={!email || !password} className="w-full py-3 text-base">
            Sign in
          </Button>
        </form>
      </Card>

      <p className="text-center text-sm text-[rgb(var(--text2))] mt-5">
        Don't have an account?{' '}
        <Link href="/signup" className="text-[rgb(var(--accent))] hover:underline no-underline">
          Sign up free
        </Link>
      </p>
      <p className="text-center mt-3">
        <Link href="/" className="text-xs text-[rgb(var(--text3))] hover:text-[rgb(var(--text2))] no-underline transition-colors">
          ← Back to home
        </Link>
      </p>
    </div>
  );
}

// Wrap in Suspense because useSearchParams requires it in Next.js 14
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-sm" />}>
      <LoginForm />
    </Suspense>
  );
}
