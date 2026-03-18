import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code       = searchParams.get('code');
  const next       = searchParams.get('next');     // Optional override
  const error      = searchParams.get('error');
  const errorDesc  = searchParams.get('error_description');

  // Handle OAuth errors coming back from provider
  if (error) {
    console.error('Auth callback error:', error, errorDesc);
    const url = new URL('/login', origin);
    url.searchParams.set('error', errorDesc ?? error);
    return NextResponse.redirect(url);
  }

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=no_code', origin));
  }

  const supabase = createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    console.error('Code exchange failed:', exchangeError);
    return NextResponse.redirect(new URL('/login?error=auth_failed', origin));
  }

  // Exchange succeeded — determine where to send the user
  // If a `next` param was provided (e.g. from a redirect after login), honour it
  if (next && next.startsWith('/')) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  // Otherwise check if they've completed onboarding
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL('/login', origin));
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarding_complete')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.onboarding_complete) {
    // New user — send to onboarding
    return NextResponse.redirect(new URL('/onboarding', origin));
  }

  // Returning user — send to dashboard
  return NextResponse.redirect(new URL('/dashboard', origin));
}
