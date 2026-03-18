'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TopBar } from '@/components/layout/AppShell';
import { Card, Button, Select, Toggle, Badge, Progress } from '@/components/ui';
import { useAppContext } from '@/components/providers/AppProvider';
import { useToast } from '@/components/providers/ToastProvider'
import { createClient } from '@/lib/supabase/client';
import type { Exercise, CameraAngle, Orientation } from '@/types';

const ANGLE_LABELS: Record<CameraAngle, string> = {
  front:    'Front',
  front_45: 'Front 45°',
  side:     'Side',
  rear:     'Rear',
  overhead: 'Overhead',
};

const MUSCLE_GROUPS = ['All', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Glutes', 'Full Body'];

export default function GeneratePage() {
  const { avatar, subscription, profile } = useAppContext();
  const { toast } = useToast();
  const router = useRouter();
  const supabase = createClient();

  const [exercises, setExercises]       = useState<Exercise[]>([]);
  const [loadingExercises, setLoadingExercises] = useState(true);
  const [exerciseId, setExerciseId]     = useState('');
  const [muscleFilter, setMuscleFilter] = useState('All');
  const [searchQuery, setSearchQuery]   = useState('');
  const [angle, setAngle]               = useState<CameraAngle>('front_45');
  const [orientation, setOrientation]   = useState<Orientation>('vertical');
  const [logoEnabled, setLogoEnabled]   = useState(true);
  const [textOverlay, setTextOverlay]   = useState(true);
  const [submitting, setSubmitting]     = useState(false);
  const [usage, setUsage]               = useState<number | null>(null);

  // ── Load exercises + usage ────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!profile) return;

    const [exerciseRes, usageRes] = await Promise.all([
      supabase.from('exercises').select('*').eq('active', true).order('name'),
      supabase.rpc('get_current_month_usage', { p_coach_id: profile.id }),
    ]);

    setExercises(exerciseRes.data ?? []);
    setUsage(usageRes.data ?? 0);
    setLoadingExercises(false);
  }, [profile]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Derived state ─────────────────────────────────────────────
  const limit = subscription?.videos_per_month ?? 100;
  const usageNum = usage ?? 0;
  const atLimit = usageNum >= limit;
  const avatarReady = avatar?.status === 'ready';
  const avatarProcessing = avatar?.status === 'processing';

  const filteredExercises = exercises.filter(e => {
    const matchesMuscle = muscleFilter === 'All' || e.primary_muscle_group?.toLowerCase() === muscleFilter.toLowerCase();
    const matchesSearch = !searchQuery || e.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesMuscle && matchesSearch;
  });

  const selectedEx = exercises.find(e => e.id === exerciseId);

  // ── Submit ────────────────────────────────────────────────────
  const submit = async () => {
    if (!exerciseId) {
      toast({ description: 'Please select an exercise first', variant: 'error' });
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exerciseId,
          cameraAngle:         angle,
          orientation,
          logoEnabled,
          textOverlayEnabled:  textOverlay,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.limitReached) {
          toast({
            title: 'Monthly limit reached',
            description: `You've used all ${limit} videos this month. Upgrade your plan for more.`,
            variant: 'error',
          });
          return;
        }
        throw new Error(data.error || 'Failed to start generation');
      }

      toast({
        title: 'Generation started!',
        description: `${selectedEx?.name} is being generated. Check your library in a few minutes.`,
        variant: 'success',
      });

      // Refresh usage count
      if (profile) {
        const { data: newUsage } = await supabase.rpc('get_current_month_usage', { p_coach_id: profile.id });
        setUsage(newUsage ?? usageNum + 1);
      }

      router.push('/library');
    } catch (err) {
      toast({
        title: 'Generation failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Provider display name ─────────────────────────────────────
  const providerName = (() => {
    const v = process.env.NEXT_PUBLIC_VIDEO_PROVIDER;
    if (!v || v === 'mock') return 'Mock (instant demo)';
    if (v === 'heygen') return 'HeyGen';
    if (v === 'synthesia') return 'Synthesia';
    return v;
  })();

  return (
    <>
      <TopBar title="Generate Video" subtitle="Create a new AI exercise demonstration" />
      <div className="p-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 max-w-5xl">

          {/* ── Left column ───────────────────────────────────── */}
          <div className="flex flex-col gap-5">

            {/* Avatar status notice */}
            {!avatarReady && (
              <Card className={`p-5 ${avatarProcessing ? 'bg-orange-500/5 border-orange-500/20' : 'bg-[rgb(var(--surface2))] border-[rgb(var(--border2))]'}`}>
                <div className="flex gap-3">
                  <span className={`text-lg flex-shrink-0 ${avatarProcessing ? 'text-orange-400' : 'text-[rgb(var(--text3))]'}`}>
                    {avatarProcessing ? '⟳' : '⚠'}
                  </span>
                  <div>
                    <p className="font-medium text-sm mb-1">
                      {avatarProcessing ? 'Avatar is training…' : 'No avatar set up'}
                    </p>
                    <p className="text-xs text-[rgb(var(--text2))] mb-3">
                      {avatarProcessing
                        ? 'Your avatar is still processing. Videos queued now will use your avatar once it\'s ready.'
                        : 'Set up your avatar to generate videos with your coaching style.'}
                    </p>
                    {!avatarProcessing && (
                      <Link href="/avatar">
                        <Button size="sm" variant="secondary">Set up avatar →</Button>
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {/* Limit reached notice */}
            {atLimit && (
              <Card className="p-5 bg-red-500/5 border-red-500/20">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-sm text-red-400 mb-1">Monthly limit reached</p>
                    <p className="text-xs text-[rgb(var(--text2))]">
                      You've used all {limit} videos this month. Upgrade to generate more.
                    </p>
                  </div>
                  <Link href="/account">
                    <Button size="sm">Upgrade plan</Button>
                  </Link>
                </div>
              </Card>
            )}

            {/* Exercise selection */}
            <Card className="p-6">
              <h3 className="font-semibold mb-4">Select exercise</h3>

              {/* Search + filter */}
              <div className="flex gap-2 mb-4 flex-wrap">
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search exercises…"
                  className="flex-1 min-w-[160px] bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-xl px-3.5 py-2 text-sm outline-none focus:border-[rgb(var(--accent))]/50 placeholder:text-[rgb(var(--text3))]"
                />
                <div className="flex gap-1 flex-wrap">
                  {['All', 'Chest', 'Back', 'Legs', 'Core'].map(m => (
                    <button
                      key={m}
                      onClick={() => setMuscleFilter(m)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        muscleFilter === m
                          ? 'bg-[rgb(var(--accent))] text-black'
                          : 'bg-[rgb(var(--surface2))] text-[rgb(var(--text2))] hover:text-[rgb(var(--text))]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {loadingExercises ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-16 rounded-xl bg-[rgb(var(--surface2))] animate-pulse" />
                  ))}
                </div>
              ) : filteredExercises.length === 0 ? (
                <div className="text-center py-8 text-[rgb(var(--text3))] text-sm">
                  No exercises found for "{searchQuery}"
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[400px] overflow-y-auto pr-1">
                  {filteredExercises.map(e => (
                    <div
                      key={e.id}
                      onClick={() => setExerciseId(e.id)}
                      className={`border rounded-xl p-3.5 cursor-pointer transition-all duration-150 ${
                        exerciseId === e.id
                          ? 'border-[rgb(var(--accent))] bg-[rgb(var(--accent))]/5'
                          : 'border-[rgb(var(--border))] hover:border-[rgb(var(--border2))] bg-[rgb(var(--surface2))]'
                      }`}
                    >
                      <p className="text-sm font-medium mb-0.5">{e.name}</p>
                      <p className="text-xs text-[rgb(var(--text3))]">
                        {e.primary_muscle_group} · {e.equipment}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-[rgb(var(--text3))] mt-3">
                {filteredExercises.length} exercise{filteredExercises.length !== 1 ? 's' : ''}
                {muscleFilter !== 'All' || searchQuery ? ' (filtered)' : ''}
              </p>
            </Card>

            {/* Options */}
            <Card className="p-6">
              <h3 className="font-semibold mb-4">Video options</h3>
              <div className="grid grid-cols-2 gap-4 mb-5">
                <Select
                  label="Camera angle"
                  value={angle}
                  onChange={e => setAngle(e.target.value as CameraAngle)}
                  options={Object.entries(ANGLE_LABELS).map(([v, l]) => ({ value: v, label: l }))}
                />
                <Select
                  label="Orientation"
                  value={orientation}
                  onChange={e => setOrientation(e.target.value as Orientation)}
                  options={[
                    { value: 'vertical',   label: 'Vertical (9:16)' },
                    { value: 'horizontal', label: 'Horizontal (16:9)' },
                    { value: 'square',     label: 'Square (1:1)' },
                  ]}
                />
              </div>
              <div className="flex gap-6">
                <Toggle checked={logoEnabled} onChange={setLogoEnabled} label="Show logo" />
                <Toggle checked={textOverlay} onChange={setTextOverlay} label="Text overlay" />
              </div>
            </Card>
          </div>

          {/* ── Right column: summary ──────────────────────────── */}
          <div>
            <Card className="p-6 sticky top-[80px]">
              <h3 className="font-semibold mb-5">Summary</h3>

              <div className="flex flex-col gap-3 mb-5 text-sm">
                {[
                  ['Exercise', selectedEx?.name ?? '—', !exerciseId],
                  ['Muscle group', selectedEx?.primary_muscle_group ?? '—', !exerciseId],
                  ['Camera', ANGLE_LABELS[angle], false],
                  ['Format', orientation.charAt(0).toUpperCase() + orientation.slice(1), false],
                  ['Logo', logoEnabled ? 'On' : 'Off', false],
                  ['Text overlay', textOverlay ? 'On' : 'Off', false],
                ].map(([k, v, dim]) => (
                  <div key={k as string} className="flex justify-between">
                    <span className="text-[rgb(var(--text3))]">{k}</span>
                    <span className={`font-medium ${dim ? 'text-[rgb(var(--text3))]' : ''}`}>{v as string}</span>
                  </div>
                ))}
              </div>

              {/* Usage meter */}
              <div className="border-t border-[rgb(var(--border))] pt-4 mb-5">
                <div className="flex justify-between text-xs text-[rgb(var(--text2))] mb-2">
                  <span>This month</span>
                  <span className={atLimit ? 'text-red-400 font-medium' : ''}>
                    {usage === null ? '…' : usageNum} / {limit}
                  </span>
                </div>
                <Progress
                  value={usageNum}
                  max={limit}
                  color={atLimit ? '#f87171' : usageNum / limit > 0.8 ? '#fb923c' : undefined}
                />
                {subscription?.current_period_end && (
                  <p className="text-[10px] text-[rgb(var(--text3))] mt-1.5">
                    Resets {new Date(subscription.current_period_end).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </p>
                )}
              </div>

              {atLimit ? (
                <>
                  <p className="text-xs text-red-400 text-center mb-3">Monthly limit reached</p>
                  <Link href="/account">
                    <Button variant="secondary" className="w-full">Upgrade plan</Button>
                  </Link>
                </>
              ) : (
                <Button
                  onClick={submit}
                  loading={submitting}
                  disabled={!exerciseId || atLimit}
                  className="w-full py-3"
                >
                  {submitting ? 'Queuing…' : 'Generate video ⚡'}
                </Button>
              )}

              <p className="text-[10px] text-[rgb(var(--text3))] text-center mt-2">
                Uses 1 credit · {limit - usageNum} remaining this month
              </p>
            </Card>
          </div>

        </div>
      </div>
    </>
  );
}
