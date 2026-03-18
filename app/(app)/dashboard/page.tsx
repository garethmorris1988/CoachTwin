'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TopBar } from '@/components/layout/AppShell';
import { Card, Badge, Progress, Button, Skeleton, EmptyState } from '@/components/ui';
import { useAppContext } from '@/components/providers/AppProvider';
import { createClient } from '@/lib/supabase/client';
import type { GenerationJob } from '@/types';

export default function DashboardPage() {
  const { profile, subscription, avatar } = useAppContext();
  const [jobs, setJobs] = useState<GenerationJob[]>([]);
  const [usage, setUsage] = useState(0);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    const load = async () => {
      const [{ data: jobData }, { data: usageData }] = await Promise.all([
        supabase.from('generation_jobs').select('*, exercise:exercises(name)').order('created_at', { ascending: false }).limit(5),
        supabase.rpc('get_current_month_usage', { p_coach_id: profile?.id }),
      ]);
      setJobs(jobData ?? []);
      setUsage(usageData ?? 0);
      setLoading(false);
    };
    if (profile) load();
  }, [profile]);

  const videoLimit = subscription?.videos_per_month ?? 100;
  const completedTotal = jobs.filter(j => j.status === 'completed').length;
  const storageGB = (completedTotal * 0.12).toFixed(1);

  const checklist = [
    { done: true, label: 'Create your account' },
    { done: !!avatar && avatar.status !== 'not_started', label: 'Upload avatar footage', href: '/avatar' },
    { done: !!subscription && ['active','trialing'].includes(subscription.status), label: 'Activate subscription', href: '/account' },
    { done: completedTotal > 0, label: 'Generate your first video', href: '/generate' },
  ];
  const checklistDone = checklist.filter(c => c.done).length;

  const avatarColor = avatar?.status === 'ready' ? 'green' : avatar?.status === 'processing' ? 'orange' : 'default';

  return (
    <>
      <TopBar title="Dashboard" subtitle={`Welcome back, ${profile?.full_name?.split(' ')[0] ?? 'Coach'}`}>
        <Link href="/generate">
          <Button size="sm">▶ Generate video</Button>
        </Link>
      </TopBar>

      <div className="p-8 flex flex-col gap-6 max-w-5xl">
        {loading ? (
          <div className="grid grid-cols-4 gap-4">
            {[0,1,2,3].map(i => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : (
          <>
            {/* Stats row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Videos', value: completedTotal, icon: '⊞', color: '#4d9fff', sub: 'All time' },
                { label: 'This Month', value: usage, icon: '▶', color: 'rgb(var(--accent))', sub: `of ${videoLimit}` },
                { label: 'Avatar', value: avatar?.status === 'ready' ? 'Ready' : avatar?.status === 'processing' ? 'Processing' : 'Not set up', icon: '◉', color: avatar?.status === 'ready' ? '#22d3a0' : '#ff9a3c', sub: 'AI avatar' },
                { label: 'Storage', value: `${storageGB} GB`, icon: '◈', color: 'rgb(var(--text2))', sub: 'of 50 GB' },
              ].map(s => (
                <Card key={s.label} className="p-5">
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-[10px] font-medium text-[rgb(var(--text3))] uppercase tracking-wider">{s.label}</span>
                    <span style={{ color: s.color }}>{s.icon}</span>
                  </div>
                  <div className="text-2xl font-bold tracking-tight mb-1" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-xs text-[rgb(var(--text3))]">{s.sub}</div>
                </Card>
              ))}
            </div>

            {/* Usage meter */}
            <Card className="p-6">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <p className="font-semibold mb-0.5">Monthly usage</p>
                  <p className="text-xs text-[rgb(var(--text2))]">{subscription?.plan ?? 'Pro'} plan · resets {new Date(subscription?.current_period_end ?? Date.now()).toLocaleDateString()}</p>
                </div>
                <Badge variant={usage / videoLimit > 0.8 ? 'red' : 'green'}>{usage} / {videoLimit} videos</Badge>
              </div>
              <Progress value={usage} max={videoLimit} color={usage / videoLimit > 0.8 ? '#ff4d6d' : 'rgb(var(--accent))'} />
              <div className="flex justify-between mt-2">
                <span className="text-xs text-[rgb(var(--text3))]">{videoLimit - usage} remaining</span>
                <Link href="/account" className="text-xs text-[rgb(var(--accent))] no-underline hover:underline">Upgrade →</Link>
              </div>
            </Card>

            {/* Onboarding checklist */}
            {checklistDone < checklist.length && (
              <Card className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <p className="font-semibold mb-0.5">Getting started</p>
                    <p className="text-xs text-[rgb(var(--text2))]">{checklistDone} of {checklist.length} complete</p>
                  </div>
                  <span className="text-sm font-medium text-[rgb(var(--accent))]">{Math.round(checklistDone / checklist.length * 100)}%</span>
                </div>
                <Progress value={checklistDone} max={checklist.length} className="mb-5" />
                <div className="flex flex-col gap-3">
                  {checklist.map((c, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0 border ${c.done ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-[rgb(var(--surface2))] border-[rgb(var(--border))] text-[rgb(var(--text3))]'}`}>
                        {c.done ? '✓' : i + 1}
                      </div>
                      <span className={`flex-1 text-sm ${c.done ? 'text-[rgb(var(--text3))] line-through' : ''}`}>{c.label}</span>
                      {!c.done && c.href && (
                        <Link href={c.href}><Button size="sm" variant="ghost">Do it →</Button></Link>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Recent generations */}
            <Card className="p-6">
              <div className="flex justify-between items-center mb-5">
                <p className="font-semibold">Recent generations</p>
                {jobs.length > 0 && <Link href="/library"><Button size="sm" variant="ghost">View all →</Button></Link>}
              </div>
              {jobs.length === 0 ? (
                <EmptyState icon="▶" title="No videos yet" description="Generate your first AI exercise demonstration video." action={<Link href="/generate"><Button size="sm">Generate video</Button></Link>} />
              ) : (
                <div className="flex flex-col gap-2">
                  {jobs.map(j => (
                    <div key={j.id} className="flex items-center gap-4 p-3.5 bg-[rgb(var(--surface2))] rounded-xl">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg flex-shrink-0 ${j.status === 'completed' ? 'bg-green-500/10 text-green-400' : 'bg-[rgb(var(--surface3))]'}`}>
                        {j.status === 'completed' ? '▶' : j.status === 'processing' ? '⟳' : '⏳'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{(j as any).exercise?.name ?? 'Unknown exercise'}</p>
                        <p className="text-xs text-[rgb(var(--text3))]">{j.camera_angle} · {j.orientation}</p>
                      </div>
                      <Badge variant={j.status === 'completed' ? 'green' : j.status === 'processing' ? 'orange' : j.status === 'failed' ? 'red' : 'default'}>
                        {j.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </>
  );
}
