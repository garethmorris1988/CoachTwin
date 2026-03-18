// ─────────────────────────────────────────────────────────────────
// HeyGen Provider
// Docs: https://docs.heygen.com
// API Key: app.heygen.com/settings → API
// ─────────────────────────────────────────────────────────────────

import type { AvatarProvider, VideoProvider } from './index';
import type {
  CreateAvatarInput, CreateAvatarResult, GetAvatarStatusResult,
  CreateGenerationJobInput, CreateGenerationJobResult, GetGenerationStatusResult,
} from '@/types';

const HEYGEN_API = 'https://api.heygen.com';

function heygenHeaders() {
  return {
    'X-Api-Key':    process.env.HEYGEN_API_KEY!,
    'Content-Type': 'application/json',
    'Accept':       'application/json',
  };
}

async function heygenFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${HEYGEN_API}${path}`, {
    ...options,
    headers: { ...heygenHeaders(), ...(options?.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`HeyGen API error ${res.status}: ${body}`);
  }
  return res.json();
}

// ─── Avatar Provider ─────────────────────────────────────────────

export const heygenAvatarProvider: AvatarProvider = {
  name: 'heygen',

  async createAvatar(input: CreateAvatarInput): Promise<CreateAvatarResult> {
    // HeyGen photo avatar creation from video
    // https://docs.heygen.com/reference/create-an-instant-avatar
    const res = await heygenFetch<{
      data: { avatar_id: string; status: string };
      error: string | null;
    }>('/v2/avatar/create', {
      method: 'POST',
      body: JSON.stringify({
        avatar_name: `coach_${input.coachId.slice(0,8)}_${Date.now()}`,
        video_url:   input.storageUrl,
        // HeyGen can also accept a presigned upload URL
      }),
    });

    if (res.error) throw new Error(`HeyGen createAvatar: ${res.error}`);

    return {
      providerAvatarId: res.data.avatar_id,
      metadata: { provider: 'heygen', raw: res.data },
    };
  },

  async getAvatarStatus(providerAvatarId: string): Promise<GetAvatarStatusResult> {
    const res = await heygenFetch<{
      data: { avatar_id: string; status: string; error?: string };
      error: string | null;
    }>(`/v2/avatar/${providerAvatarId}`);

    if (res.error) return { status: 'failed', error: res.error };

    const statusMap: Record<string, 'processing' | 'ready' | 'failed'> = {
      pending:    'processing',
      processing: 'processing',
      completed:  'ready',
      failed:     'failed',
      error:      'failed',
    };

    return {
      status:   statusMap[res.data.status] || 'processing',
      metadata: { raw: res.data },
      error:    res.data.error,
    };
  },

  async deleteAvatar(providerAvatarId: string): Promise<void> {
    await heygenFetch(`/v2/avatar/${providerAvatarId}`, { method: 'DELETE' });
  },
};

// ─── Video Provider ──────────────────────────────────────────────

const ORIENTATION_MAP: Record<string, { width: number; height: number }> = {
  vertical:   { width: 720,  height: 1280 },
  horizontal: { width: 1280, height: 720 },
  square:     { width: 720,  height: 720 },
};

export const heygenVideoProvider: VideoProvider = {
  name: 'heygen',

  async createGenerationJob(input: CreateGenerationJobInput): Promise<CreateGenerationJobResult> {
    const dims = ORIENTATION_MAP[input.orientation] || ORIENTATION_MAP.vertical;

    // Build the coaching script based on the exercise
    const script = buildExerciseScript(input.exerciseName, input.cameraAngle);

    const res = await heygenFetch<{
      data: { video_id: string };
      error: string | null;
    }>('/v2/video/generate', {
      method: 'POST',
      body: JSON.stringify({
        video_inputs: [{
          character: {
            type:      'avatar',
            avatar_id: input.providerAvatarId,
            avatar_style: 'normal',
          },
          voice: {
            type:     'text',
            input_text: script,
            // Voice cloning would go here with a voice_id
          },
          background: {
            type:  'color',
            value: input.brandColor || '#1a1a1a',
          },
        }],
        dimension: dims,
        aspect_ratio: input.orientation === 'vertical' ? '9:16' : input.orientation === 'horizontal' ? '16:9' : '1:1',
        test: process.env.NODE_ENV !== 'production', // HeyGen test mode (free, watermarked)
        title: `${input.exerciseName} Demo`,
        callback_id: `job_${input.coachId}_${Date.now()}`,
      }),
    });

    if (res.error) throw new Error(`HeyGen createJob: ${res.error}`);

    return {
      providerJobId: res.data.video_id,
      metadata: { provider: 'heygen', raw: res.data },
    };
  },

  async getGenerationStatus(providerJobId: string): Promise<GetGenerationStatusResult> {
    const res = await heygenFetch<{
      data: {
        video_id:      string;
        status:        string;
        video_url?:    string;
        thumbnail_url?: string;
        duration?:     number;
        error?:        string;
      };
      error: string | null;
    }>(`/v1/video_status.get?video_id=${providerJobId}`);

    if (res.error) return { status: 'failed', error: res.error };

    const statusMap: Record<string, 'queued' | 'processing' | 'completed' | 'failed'> = {
      pending:    'queued',
      processing: 'processing',
      completed:  'completed',
      failed:     'failed',
      error:      'failed',
    };

    return {
      status:          statusMap[res.data.status] || 'processing',
      videoUrl:        res.data.video_url,
      thumbnailUrl:    res.data.thumbnail_url,
      durationSeconds: res.data.duration,
      metadata:        { raw: res.data },
      error:           res.data.error,
    };
  },

  async cancelJob(providerJobId: string): Promise<void> {
    // HeyGen doesn't have a cancel endpoint; log it
    console.log(`[heygen] Cancel requested for ${providerJobId} (not supported by API)`);
  },
};

// ─── Helpers ─────────────────────────────────────────────────────

function buildExerciseScript(exerciseName: string, cameraAngle: string): string {
  const angleDesc = cameraAngle === 'side' ? 'side view'
    : cameraAngle === 'rear' ? 'rear view'
    : cameraAngle === 'overhead' ? 'overhead view'
    : 'front-facing view';

  return `Let me show you the ${exerciseName}. Watch this ${angleDesc} demonstration. `
       + `Focus on maintaining proper form throughout the entire movement. `
       + `Control the descent, drive through at the top, and breathe steadily. `
       + `This is your ${exerciseName}. Practice this with good form every time.`;
}
