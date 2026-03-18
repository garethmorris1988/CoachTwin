'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { TopBar } from '@/components/layout/AppShell';
import { Card, Button, Badge, Modal, EmptyState, Skeleton } from '@/components/ui';
import { useAppContext } from '@/components/providers/AppProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { createClient } from '@/lib/supabase/client';
import type { GenerationJob, GeneratedVideo } from '@/types';

type View = 'grid' | 'list';

// A job enriched with its joined video row
type EnrichedJob = GenerationJob & {
  exercise?: { name: string; primary_muscle_group: string };
  video?:    GeneratedVideo;
};

export default function LibraryPage() {
  const { profile } = useAppContext();
  const { toast }   = useToast();
  const supabase    = createClient();

  const [jobs, setJobs]       = useState<EnrichedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView]       = useState<View>('grid');
  const [filter, setFilter]   = useState('');
  const [preview, setPreview] = useState<EnrichedJob | null>(null);

  // ── Load all jobs ─────────────────────────────────────────────
  const loadJobs = useCallback(async () => {
    if (!profile) return;
    const { data, error } = await supabase
      .from('generation_jobs')
      .select(`
        *,
        exercise:exercises(name, primary_muscle_group),
        video:generated_videos(*)
      `)
      .eq('coach_id', profile.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load jobs:', error);
    } else {
      setJobs((data ?? []) as EnrichedJob[]);
    }
    setLoading(false);
  }, [profile]);

  useEffect(() => { loadJobs(); }, [loadJobs]);

  // ── Auto-refresh while jobs are active ────────────────────────
  useEffect(() => {
    const hasActive = jobs.some(j => ['queued', 'processing'].includes(j.status));
    if (!hasActive) return;
    const interval = setInterval(loadJobs, 5000);
    return () => clearInterval(interval);
  }, [jobs, loadJobs]);

  // ── Retry a failed job ────────────────────────────────────────
  const retry = async (job: EnrichedJob) => {
    const res = await fetch('/api/jobs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId: job.id }),
    });
    const data = await res.json();
    if (res.ok) {
      toast({ description: 'Job requeued — check back in a few minutes', variant: 'success' });
      loadJobs();
    } else {
      toast({ title: 'Retry failed', description: data.error, variant: 'error' });
    }
  };

  // ── Copy embed link (uses real embed token) ───────────────────
  const copyEmbed = (job: EnrichedJob) => {
    const token = job.video?.embed_token;
    if (!token) {
      toast({ description: 'Embed link not available yet', variant: 'error' });
      return;
    }
    const url = `${window.location.origin}/embed/${token}`;
    navigator.clipboard.writeText(url).then(
      () => toast({ description: 'Embed link copied!', variant: 'success' }),
      () => toast({ description: 'Could not copy — try manually', variant: 'error' })
    );
  };

  // ── Copy iframe snippet ───────────────────────────────────────
  const copyIframe = (job: EnrichedJob) => {
    const token = job.video?.embed_token;
    if (!token) return;
    const url = `${window.location.origin}/embed/${token}`;
    const snippet = `<iframe src="${url}" width="400" height="711" frameborder="0" allowfullscreen></iframe>`;
    navigator.clipboard.writeText(snippet).then(
      () => toast({ description: 'Iframe code copied!', variant: 'success' }),
      () => {}
    );
  };

  // ── Download video ────────────────────────────────────────────
  const download = async (job: EnrichedJob) => {
    const url = job.video?.storage_url;
    if (!url) {
      toast({ description: 'Video file not available yet', variant: 'error' });
      return;
    }
    // Increment download count
    if (job.video?.id) {
      void supabase.rpc('increment_download_count', { p_video_id: job.video.id });
    }
    // Trigger browser download
    const a = document.createElement('a');
    a.href = url;
    a.download = `${job.exercise?.name ?? 'exercise'}-demo.mp4`;
    a.target = '_blank';
    a.click();
  };

  // ── Derived lists ─────────────────────────────────────────────
  const inProgress  = jobs.filter(j => ['queued', 'processing'].includes(j.status));
  const failed      = jobs.filter(j => j.status === 'failed');
  const completed   = jobs.filter(j => j.status === 'completed');
  const cancelled   = jobs.filter(j => j.status === 'cancelled');

  const filtered = completed.filter(j =>
    !filter || j.exercise?.name?.toLowerCase().includes(filter.toLowerCase())
  );

  const formatDuration = (s?: number | null) => {
    if (!s) return null;
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const formatSize = (bytes?: number | null) => {
    if (!bytes) return null;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <>
      <TopBar
        title="Video Library"
        subtitle={`${completed.length} completed video${completed.length !== 1 ? 's' : ''}`}
      >
        <Link href="/generate">
          <Button size="sm">⚡ Generate</Button>
        </Link>
      </TopBar>

      <div className="p-8">

        {/* ── In-progress banner ────────────────────────────────── */}
        {inProgress.length > 0 && (
          <Card className="p-5 mb-6 border-[rgb(var(--accent))]/20 bg-[rgb(var(--accent))]/3">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-2 h-2 rounded-full bg-[rgb(var(--accent))] animate-pulse" />
              <span className="text-sm font-medium">
                {inProgress.length} video{inProgress.length > 1 ? 's' : ''} generating…
              </span>
              <span className="text-xs text-[rgb(var(--text3))]">(auto-refreshing)</span>
            </div>
            <div className="flex flex-col gap-2">
              {inProgress.map(j => (
                <div key={j.id} className="flex justify-between items-center text-sm">
                  <span className="text-[rgb(var(--text2))]">{j.exercise?.name ?? 'Unknown exercise'}</span>
                  <Badge variant={j.status === 'queued' ? 'default' : 'orange'}>
                    {j.status}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* ── Failed banner ─────────────────────────────────────── */}
        {failed.length > 0 && (
          <Card className="p-5 mb-6 bg-red-500/5 border-red-500/20">
            <p className="text-sm font-medium text-red-400 mb-3">
              {failed.length} failed generation{failed.length > 1 ? 's' : ''}
            </p>
            <div className="flex flex-col gap-2">
              {failed.map(j => (
                <div key={j.id} className="flex justify-between items-center gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{j.exercise?.name ?? 'Unknown'}</p>
                    {j.error_message && (
                      <p className="text-xs text-[rgb(var(--text3))] font-mono truncate">{j.error_message}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => retry(j)}
                    disabled={j.retry_count >= 3}
                  >
                    {j.retry_count >= 3 ? 'Max retries' : 'Retry'}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* ── Toolbar ───────────────────────────────────────────── */}
        {completed.length > 0 && (
          <div className="flex gap-3 mb-6 flex-wrap">
            <input
              value={filter}
              onChange={e => setFilter(e.target.value)}
              placeholder="Filter by exercise…"
              className="flex-1 min-w-[200px] bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[rgb(var(--accent))]/50 placeholder:text-[rgb(var(--text3))]"
            />
            <div className="flex bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-xl overflow-hidden">
              {(['grid', 'list'] as View[]).map(v => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-4 py-2.5 text-sm transition-colors ${
                    view === v
                      ? 'bg-[rgb(var(--surface3))] text-[rgb(var(--text))]'
                      : 'text-[rgb(var(--text3))] hover:text-[rgb(var(--text))]'
                  }`}
                >
                  {v === 'grid' ? '⊞' : '≡'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Content ───────────────────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[9/16] max-h-60 rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 && inProgress.length === 0 && failed.length === 0 ? (
          <EmptyState
            icon="⊞"
            title="No videos yet"
            description={
              filter
                ? `No videos matching "${filter}"`
                : jobs.length === 0
                  ? 'Generate your first AI exercise demonstration.'
                  : 'Completed videos will appear here.'
            }
            action={
              !filter ? (
                <Link href="/generate">
                  <Button>Generate video ⚡</Button>
                </Link>
              ) : undefined
            }
          />
        ) : view === 'grid' ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map(j => (
              <Card key={j.id} className="overflow-hidden group cursor-pointer" onClick={() => setPreview(j)}>
                {/* Thumbnail */}
                <div className="aspect-[9/16] max-h-56 relative overflow-hidden bg-gradient-to-br from-[rgb(var(--surface2))] to-[rgb(var(--surface3))]">
                  {j.video?.thumbnail_url ? (
                    <img
                      src={j.video.thumbnail_url}
                      alt={j.exercise?.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl opacity-20">
                      🎬
                    </div>
                  )}
                  {/* Play overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-black/60 flex items-center justify-center text-sm">▶</div>
                  </div>
                  {/* Duration badge */}
                  {j.video?.duration_seconds && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                      {formatDuration(j.video.duration_seconds)}
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <p className="text-sm font-medium truncate mb-0.5">{j.exercise?.name}</p>
                  <p className="text-[10px] text-[rgb(var(--text3))] mb-3">
                    {j.camera_angle.replace('_', ' ')} · {j.orientation}
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      onClick={e => { e.stopPropagation(); download(j); }}
                      className="flex-1 text-xs py-1.5 rounded-lg bg-[rgb(var(--surface2))] border border-[rgb(var(--border))] hover:border-[rgb(var(--border2))] transition-colors text-center"
                    >
                      ⬇ Download
                    </button>
                    <button
                      onClick={e => { e.stopPropagation(); copyEmbed(j); }}
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-[rgb(var(--surface2))] border border-[rgb(var(--border))] hover:border-[rgb(var(--border2))] transition-colors"
                      title="Copy embed link"
                    >
                      ⧉
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map(j => (
              <Card key={j.id} className="px-5 py-4 flex items-center gap-4">
                {/* Thumbnail */}
                <div className="w-12 h-16 rounded-lg overflow-hidden bg-[rgb(var(--surface2))] flex-shrink-0">
                  {j.video?.thumbnail_url ? (
                    <img src={j.video.thumbnail_url} alt={j.exercise?.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xl opacity-20">🎬</div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{j.exercise?.name}</p>
                  <p className="text-xs text-[rgb(var(--text3))]">
                    {j.camera_angle.replace('_', ' ')} · {j.orientation}
                    {j.video?.duration_seconds && ` · ${formatDuration(j.video.duration_seconds)}`}
                    {j.video?.file_size && ` · ${formatSize(j.video.file_size)}`}
                  </p>
                  <p className="text-[10px] text-[rgb(var(--text3))] mt-0.5">
                    {new Date(j.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    {j.video && ` · ${j.video.view_count} view${j.video.view_count !== 1 ? 's' : ''}`}
                  </p>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => setPreview(j)}>Preview</Button>
                  <Button size="sm" variant="ghost" onClick={() => download(j)}>⬇</Button>
                  <Button size="sm" variant="ghost" onClick={() => copyEmbed(j)} title="Copy embed link">⧉</Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* ── Preview modal ────────────────────────────────────────── */}
      {preview && (
        <Modal
          title={preview.exercise?.name ?? 'Video preview'}
          onClose={() => setPreview(null)}
          width={560}
        >
          {/* Video player or thumbnail */}
          <div className="mb-5 rounded-xl overflow-hidden bg-black flex items-center justify-center"
               style={{ aspectRatio: preview.orientation === 'horizontal' ? '16/9' : preview.orientation === 'square' ? '1/1' : '9/16', maxHeight: '340px' }}>
            {preview.video?.storage_url ? (
              <video
                src={preview.video.storage_url}
                poster={preview.video.thumbnail_url ?? undefined}
                controls
                playsInline
                className="w-full h-full object-contain"
                style={{ maxHeight: '340px' }}
              />
            ) : preview.video?.thumbnail_url ? (
              <img src={preview.video.thumbnail_url} alt="Thumbnail" className="w-full h-full object-cover" />
            ) : (
              <div className="text-6xl opacity-20">🎬</div>
            )}
          </div>

          {/* Metadata grid */}
          <div className="grid grid-cols-3 gap-4 mb-5 text-sm">
            {[
              ['Camera',       preview.camera_angle.replace('_', ' ')],
              ['Format',       preview.orientation],
              ['Logo',         preview.logo_enabled ? 'On' : 'Off'],
              ['Text overlay', preview.text_overlay_enabled ? 'On' : 'Off'],
              ['Duration',     formatDuration(preview.video?.duration_seconds) ?? '—'],
              ['File size',    formatSize(preview.video?.file_size) ?? '—'],
              ['Views',        String(preview.video?.view_count ?? 0)],
              ['Downloads',    String(preview.video?.download_count ?? 0)],
              ['Created',      new Date(preview.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })],
            ].map(([k, v]) => (
              <div key={k}>
                <p className="text-[10px] text-[rgb(var(--text3))] uppercase tracking-wider mb-1">{k}</p>
                <p className="font-medium capitalize">{v}</p>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3 flex-wrap">
            <Button
              className="flex-1 justify-center"
              onClick={() => { download(preview); setPreview(null); }}
              disabled={!preview.video?.storage_url}
            >
              ⬇ Download
            </Button>
            <Button variant="secondary" onClick={() => copyEmbed(preview)} disabled={!preview.video?.embed_token}>
              ⧉ Copy embed link
            </Button>
            <Button variant="secondary" onClick={() => copyIframe(preview)} disabled={!preview.video?.embed_token}>
              {'</>'} Copy iframe
            </Button>
          </div>

          {/* Embed URL preview */}
          {preview.video?.embed_token && (
            <div className="mt-4 p-3 bg-[rgb(var(--surface2))] rounded-xl">
              <p className="text-[10px] text-[rgb(var(--text3))] uppercase tracking-wider mb-1.5">Embed URL</p>
              <p className="text-xs font-mono text-[rgb(var(--text2))] break-all">
                {typeof window !== 'undefined' ? window.location.origin : ''}/embed/{preview.video.embed_token}
              </p>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
