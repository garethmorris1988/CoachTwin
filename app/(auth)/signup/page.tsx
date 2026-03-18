'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button, Input, Card } from '@/components/ui';
import { useToast } from '@/components/providers/ToastProvider';

export default function SignupPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast({ description: 'Password must be at least 8 characters', variant: 'error' });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: name } },
    });
    if (error) {
      toast({ title: 'Sign up failed', description: error.message, variant: 'error' });
      setLoading(false);
      return;
    }
    router.push('/onboarding');
  };

  return (
    <div className="w-full max-w-sm">
      <div className="text-center mb-8">
        <Link href="/" className="inline-flex items-center justify-center w-10 h-10 bg-[rgb(var(--accent))] rounded-xl text-black font-bold text-lg mb-4 no-underline">⚡</Link>
        <h1 className="text-2xl font-bold mb-1.5">Create your account</h1>
        <p className="text-sm text-[rgb(var(--text2))]">Start your free 14-day trial</p>
      </div>
      <Card className="p-8">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <Input label="Full name" value={name} onChange={e => setName(e.target.value)} placeholder="Alex Johnson" required />
          <Input label="Email address" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
          <Input label="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 8 characters" required hint="Minimum 8 characters" />
          <Button type="submit" loading={loading} className="w-full py-3 text-base">Create account</Button>
          <p className="text-[10px] text-center text-[rgb(var(--text3))]">By signing up you agree to our Terms of Service and Privacy Policy.</p>
        </form>
      </Card>
      <p className="text-center text-sm text-[rgb(var(--text2))] mt-5">
        Already have an account?{' '}
        <Link href="/login" className="text-[rgb(var(--accent))] hover:underline no-underline">Sign in</Link>
      </p>
    </div>
  );
}
