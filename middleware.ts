import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Routes that never require authentication
const PUBLIC_ROUTES = new Set(['/', '/pricing', '/login', '/signup', '/about']);

// Routes that authenticated users should skip (e.g. login page)
const AUTH_ROUTES = new Set(['/login', '/signup']);

// Routes that bypass the onboarding check
// (onboarding itself, plus API routes and embed pages)
const SKIP_ONBOARDING_CHECK = (pathname: string) =>
  pathname === '/onboarding' ||
  pathname.startsWith('/api/') ||
  pathname.startsWith('/embed/') ||
  pathname.startsWith('/_next/') ||
  pathname.startsWith('/auth/');

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const pathname    = request.nextUrl.pathname;

  // ── Skip entirely if Supabase not configured (local dev without env vars) ──
  if (
    !supabaseUrl || !supabaseKey ||
    supabaseUrl === 'https://your-project-ref.supabase.co' ||
    supabaseUrl === 'https://your-project.supabase.co'
  ) {
    return supabaseResponse;
  }

  // ── Build Supabase SSR client that syncs cookies ──────────────
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // IMPORTANT: Do not call supabase.auth.getSession() here.
  // Always use getUser() which re-validates the token with Supabase servers.
  const { data: { user } } = await supabase.auth.getUser();

  // ── Static/API/embed routes — always allow ────────────────────
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/embed/') ||
    pathname.startsWith('/auth/') ||
    pathname.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|css|js)$/)
  ) {
    return supabaseResponse;
  }

  // ── Public routes — allow, but redirect logged-in users away from auth pages ──
  if (PUBLIC_ROUTES.has(pathname)) {
    if (user && AUTH_ROUTES.has(pathname)) {
      // Logged-in user hitting /login or /signup → send to dashboard
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return supabaseResponse;
  }

  // ── Protected routes — require auth ──────────────────────────
  if (!user) {
    const loginUrl = new URL('/login', request.url);
    // Preserve the intended destination so we can redirect after login
    if (pathname !== '/dashboard') {
      loginUrl.searchParams.set('redirectTo', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // ── Onboarding gate — send incomplete users to onboarding ────
  if (!SKIP_ONBOARDING_CHECK(pathname)) {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_complete')
        .eq('id', user.id)
        .single();

      if (profile && !profile.onboarding_complete) {
        return NextResponse.redirect(new URL('/onboarding', request.url));
      }
    } catch (err) {
      // If profile fetch fails (e.g. new user whose trigger hasn't fired yet),
      // redirect to onboarding as a safe default
      console.warn('Middleware: profile fetch failed, redirecting to onboarding', err);
      return NextResponse.redirect(new URL('/onboarding', request.url));
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - Any file extension (images, fonts, etc.)
     */
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
