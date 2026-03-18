'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { TopBar } from '@/components/layout/AppShell';
import { Card, Button, Progress, Badge } from '@/components/ui';
import { useAppContext } from '@/components/providers/AppProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { createClient } from '@/lib/supabase/client';
import type { AvatarStatus } from '@/types';

const STATUS_LABELS: Record<AvatarStatus, string> = {
  not_started: 'Not started',
  uploaded:    'Upload received',
  processing:  'Training in progress',
  ready:       'Ready',
  failed:      'Failed',
};

const STATUS_DESC: Record<AvatarStatus, string> = {
  not_started: 'Upload 2–3 minutes of coaching footage to create your AI avatar.',
  uploaded:    'Footage received. Processing will begin shortly.',
  processing:  'Your avatar is being trained on your footage. This typically takes 2–4 hours. You\'ll receive an email when it\'s ready.',
  ready:       'Your avatar is ready. You can now generate AI exercise demonstration videos.',
  failed:      'Avatar processing failed. Please upload new footage to try again.',
};

export default function AvatarPage() {
  const { avatar, refreshAvatar, profile } = useAppContext();
  const { toast } = useToast();
  const supabase = createClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [uploading, setUploading]     = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState<'idle' | 'uploading' | 'registering' | 'done'>('idle');
  const [deleting, setDeleting]       = useState(false);

  const status: AvatarStatus = avatar?.status ?? 'not_started';

  // ── Live status polling while processing ──────────────────────
  const poll = useCallback(async () => {
    await refreshAvatar();
  }, [refreshAvatar]);

  useEffect(() => {
    if (status !== 'processing' && status !== 'uploaded') return;
    const interval = setInterval(poll, 8000);
    return () => clearInterval(interval);
  }, [status, poll]);

  // ── File validation ───────────────────────────────────────────
  const validateFile = (file: File): string | null => {
    const allowed = ['video/mp4', 'video/quicktime', 'video/webm'];
    if (!allowed.includes(file.type)) return 'Only MP4, MOV, or WebM files are supported.';
    if (file.size > 2 * 1024 * 1024 * 1024) return 'File must be under 2 GB.';
    if (file.size < 10 * 1024) return 'File seems too small. Please upload a real video.';
    return null;
  };

  // ── Upload handler ────────────────────────────────────────────
  const handleFile = async (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      toast({ title: 'Invalid file', description: validationError, variant: 'error' });
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setUploadStage('uploading');

    try {
      const path = `${profile!.id}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

      // ── Stream to Supabase Storage with progress simulation ──
      // Supabase JS doesn't expose upload progress natively, so we
      // simulate progress during the upload then jump to 95 on completion.
      const progressTimer = setInterval(() => {
        setUploadProgress(p => {
          const increment = p < 30 ? 5 : p < 60 ? 3 : p < 85 ? 1 : 0;
          return Math.min(p + increment, 88);
        });
      }, 400);

      const { error: uploadError } = await supabase.storage
        .from('avatar-uploads')
        .upload(path, file, {
          cacheControl: '3600',
          upsert: false,
        });

      clearInterval(progressTimer);

      if (uploadError) {
        // If bucket doesn't exist in dev, give helpful message
        if (uploadError.message?.includes('Bucket not found')) {
          throw new Error('Storage bucket "avatar-uploads" not found. Run the Supabase migrations first.');
        }
        throw uploadError;
      }

      setUploadProgress(92);
      setUploadStage('registering');

      // Get a signed URL (private bucket) or public URL
      const { data: signedData } = await supabase.storage
        .from('avatar-uploads')
        .createSignedUrl(path, 60 * 60 * 24 * 7); // 7 days

      // Register upload + trigger processing
      const res = await fetch('/api/avatars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName:   file.name,
          fileSize:   file.size,
          mimeType:   file.type,
          storagePath: path,
          storageUrl: signedData?.signedUrl ?? null,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to register upload');

      setUploadProgress(100);
      setUploadStage('done');

      toast({
        title: 'Upload complete!',
        description: 'Your avatar is queued for training. We\'ll email you when it\'s ready (usually 2–4 hours).',
        variant: 'success',
      });

      await refreshAvatar();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      toast({ title: 'Upload failed', description: message, variant: 'error' });
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadStage('idle');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  // ── Reset / delete avatar ─────────────────────────────────────
  const handleDelete = async () => {
    if (!confirm('Delete your avatar and all uploaded footage? This cannot be undone.')) return;
    setDeleting(true);
    try {
      const res = await fetch('/api/avatars', { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ description: 'Avatar deleted. You can upload new footage anytime.', variant: 'success' });
      await refreshAvatar();
    } catch (err) {
      toast({ title: 'Delete failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  // ── Drag-and-drop ─────────────────────────────────────────────
  const [dragging, setDragging] = useState(false);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  // ── Status ring color ─────────────────────────────────────────
  const ringColor = {
    ready:       'border-green-500/40 bg-green-500/10',
    processing:  'border-orange-500/40 bg-orange-500/10',
    uploaded:    'border-blue-500/40 bg-blue-500/10',
    failed:      'border-red-500/40 bg-red-500/10',
    not_started: 'border-[rgb(var(--border2))] bg-[rgb(var(--surface2))]',
  }[status];

  const ringIcon = {
    ready:       '◉',
    processing:  '⟳',
    uploaded:    '⬆',
    failed:      '✕',
    not_started: '◎',
  }[status];

  const badgeVariant: Record<AvatarStatus, 'green' | 'orange' | 'blue' | 'red' | 'default'> = {
    ready:       'green',
    processing:  'orange',
    uploaded:    'blue',
    failed:      'red',
    not_started: 'default',
  };

  const uploadStageLabelMap = {
    idle:        '',
    uploading:   'Uploading footage...',
    registering: 'Queuing for processing...',
    done:        'Complete!',
  };

  return (
    <>
      <TopBar title="My Avatar" subtitle="Manage your AI coaching avatar" />
      <div className="p-8 max-w-2xl flex flex-col gap-6">

        {/* ── Status card ─────────────────────────────────────── */}
        <Card className="p-7">
          <div className="flex items-center gap-5 flex-wrap">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center text-3xl flex-shrink-0 border-2 transition-all ${ringColor} ${status === 'processing' ? 'animate-pulse' : ''}`}>
              <span className={status === 'processing' ? 'animate-spin inline-block' : ''}>{ringIcon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <h2 className="text-lg font-bold">AI Avatar</h2>
                <Badge variant={badgeVariant[status]}>{STATUS_LABELS[status]}</Badge>
              </div>
              <p className="text-sm text-[rgb(var(--text2))] leading-relaxed">{STATUS_DESC[status]}</p>
              {avatar?.error_message && (
                <p className="text-xs text-red-400 mt-2 font-mono">{avatar.error_message}</p>
              )}
            </div>
          </div>

          {status === 'processing' && (
            <div className="mt-5 p-4 bg-orange-500/5 rounded-xl border border-orange-500/20">
              <div className="flex justify-between text-xs text-[rgb(var(--text2))] mb-2">
                <span>Training your avatar</span>
                <span className="text-orange-400 animate-pulse">Processing…</span>
              </div>
              <div className="w-full h-1.5 bg-[rgb(var(--surface2))] rounded-full overflow-hidden">
                <div className="h-full bg-orange-400 rounded-full animate-pulse" style={{ width: '65%' }} />
              </div>
              <p className="text-[10px] text-[rgb(var(--text3))] mt-2">This page auto-refreshes. You can close it and come back later.</p>
            </div>
          )}

          {(status === 'processing' || status === 'ready') && (
            <div className="mt-4 flex justify-end">
              <Button size="sm" variant="danger" onClick={handleDelete} loading={deleting}>
                {status === 'ready' ? 'Replace avatar' : 'Cancel & re-upload'}
              </Button>
            </div>
          )}
        </Card>

        {/* ── Upload zone ──────────────────────────────────────── */}
        {(status === 'not_started' || status === 'failed') && (
          <Card className="p-7">
            <h3 className="font-semibold mb-1">Upload footage</h3>
            <p className="text-sm text-[rgb(var(--text2))] mb-5">2–3 minutes of video · MP4, MOV, or WebM · Max 2 GB</p>

            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
            />

            {uploading ? (
              <div className="text-center py-10">
                <div className="text-4xl mb-5 animate-pulse">
                  {uploadStage === 'registering' ? '⟳' : '⬆'}
                </div>
                <p className="font-semibold mb-1">{uploadStageLabelMap[uploadStage]}</p>
                <p className="text-sm text-[rgb(var(--text3))] mb-5">
                  {uploadStage === 'uploading' && 'Uploading to secure storage…'}
                  {uploadStage === 'registering' && 'Queuing your avatar for AI training…'}
                  {uploadStage === 'done' && 'All done!'}
                </p>
                <div className="max-w-xs mx-auto">
                  <Progress value={uploadProgress} />
                  <p className="text-xs text-[rgb(var(--text3))] mt-1.5 text-right">{uploadProgress}%</p>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-200 ${
                  dragging
                    ? 'border-[rgb(var(--accent))] bg-[rgb(var(--accent))]/5'
                    : 'border-[rgb(var(--border2))] hover:border-[rgb(var(--accent))]/40 hover:bg-[rgb(var(--surface2))]'
                }`}
              >
                <div className="text-4xl mb-4 opacity-40">⬆</div>
                <p className="font-semibold mb-1">Click to upload or drag and drop</p>
                <p className="text-sm text-[rgb(var(--text3))]">MP4 · MOV · WebM · Max 2 GB · Min 2 minutes</p>
              </div>
            )}
          </Card>
        )}

        {/* ── Ready state: summary ─────────────────────────────── */}
        {status === 'ready' && avatar?.ready_at && (
          <Card className="p-5 border-green-500/20 bg-green-500/5">
            <div className="flex items-center gap-3">
              <span className="text-green-400 text-xl">✓</span>
              <div>
                <p className="font-medium text-sm">Avatar ready since {new Date(avatar.ready_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                <p className="text-xs text-[rgb(var(--text2))] mt-0.5">Provider: <span className="font-mono">{avatar.provider}</span></p>
              </div>
            </div>
          </Card>
        )}

        {/* ── Guidelines ───────────────────────────────────────── */}
        <Card className="p-7">
          <h3 className="font-semibold mb-5">Filming guidelines</h3>
          <div className="flex flex-col gap-5">
            {[
              ['◉', 'Lighting', 'Film in a bright, evenly lit space. Natural light or softbox lighting works best. Avoid harsh shadows on your face.'],
              ['⊞', 'Background', 'Plain, neutral background — white or light grey walls are ideal. Avoid busy patterns.'],
              ['▶', 'Movement', 'Walk through 5–6 exercises at a normal coaching pace. Speak your cues aloud as you demonstrate.'],
              ['⊙', 'Duration', '2–3 minutes minimum. Longer footage generally produces better avatar quality.'],
              ['◈', 'Camera', 'Film at eye level. Keep your full upper body in frame. Landscape or portrait both work.'],
            ].map(([icon, title, desc]) => (
              <div key={title as string} className="flex gap-4">
                <span className="text-[rgb(var(--accent))] mt-0.5 flex-shrink-0">{icon}</span>
                <div>
                  <p className="font-medium text-sm mb-1">{title}</p>
                  <p className="text-xs text-[rgb(var(--text2))] leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

      </div>
    </>
  );
}
