'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAppContext } from '@/components/providers/AppProvider';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/utils/cn';

const NAV = [
  { href: '/dashboard', icon: '⬡', label: 'Dashboard' },
  { href: '/avatar', icon: '◉', label: 'My Avatar' },
  { href: '/generate', icon: '▶', label: 'Generate' },
  { href: '/library', icon: '⊞', label: 'Video Library' },
  { href: '/account', icon: '⊙', label: 'Account' },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, subscription } = useAppContext();
  const supabase = createClient();

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const isAdmin = profile?.role === 'admin';

  return (
    <aside className="w-[220px] bg-[rgb(var(--surface))] border-r border-[rgb(var(--border))] flex flex-col h-screen fixed left-0 top-0 z-40">
      {/* Logo */}
      <div className="p-5 border-b border-[rgb(var(--border))]">
        <Link href="/dashboard" className="flex items-center gap-2.5 no-underline">
          <div className="w-8 h-8 bg-[rgb(var(--accent))] rounded-lg flex items-center justify-center text-black font-bold text-sm">⚡</div>
          <span className="font-bold text-sm tracking-tight">CoachTwin</span>
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 flex flex-col gap-0.5">
        {NAV.map(n => (
          <Link key={n.href} href={n.href} className={cn(
            'flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 no-underline',
            pathname === n.href || pathname.startsWith(n.href + '/')
              ? 'bg-[rgb(var(--surface3))] text-[rgb(var(--text))] font-medium'
              : 'text-[rgb(var(--text2))] hover:text-[rgb(var(--text))] hover:bg-[rgb(var(--surface2))]'
          )}>
            <span className="w-4 text-center text-base">{n.icon}</span>
            {n.label}
          </Link>
        ))}
        {isAdmin && (
          <Link href="/admin" className={cn(
            'flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 no-underline mt-2 border-t border-[rgb(var(--border))] pt-4',
            pathname === '/admin' ? 'text-[rgb(var(--accent))] font-medium' : 'text-[rgb(var(--text3))] hover:text-[rgb(var(--text))]'
          )}>
            <span className="w-4 text-center">⚙</span>
            Admin
          </Link>
        )}
      </nav>

      {/* User */}
      <div className="p-4 border-t border-[rgb(var(--border))]">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[rgb(var(--accent))] to-blue-500 flex items-center justify-center text-xs font-bold text-black flex-shrink-0">
            {profile?.full_name?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate">{profile?.full_name ?? 'Coach'}</p>
            <p className="text-[10px] text-[rgb(var(--text3))] capitalize">{subscription?.plan ?? 'free'} plan</p>
          </div>
        </div>
        <button onClick={signOut} className="w-full text-left text-xs text-[rgb(var(--text3))] hover:text-[rgb(var(--text))] transition-colors py-1">
          Sign out →
        </button>
      </div>
    </aside>
  );
}

export function TopBar({ title, subtitle, children }: {
  title: string; subtitle?: string; children?: React.ReactNode;
}) {
  return (
    <header className="h-16 flex items-center justify-between px-8 border-b border-[rgb(var(--border))] bg-[rgb(var(--bg))] sticky top-0 z-30">
      <div>
        <h1 className="font-semibold text-lg leading-tight">{title}</h1>
        {subtitle && <p className="text-xs text-[rgb(var(--text3))]">{subtitle}</p>}
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 min-h-screen bg-[rgb(var(--bg))]">
        {children}
      </main>
    </div>
  );
}
