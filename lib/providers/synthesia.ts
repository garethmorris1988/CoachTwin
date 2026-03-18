// ─────────────────────────────────────────────────────────────────
// Synthesia Provider
// Docs: https://docs.synthesia.io
// API Key: app.synthesia.io → Account Settings → API
// Note: Synthesia requires enterprise approval for custom avatars
// ─────────────────────────────────────────────────────────────────

import type { AvatarProvider, VideoProvider } from './index';
import type {
  CreateAvatarInput, CreateAvatarResult, GetAvatarStatusResult,
  CreateGenerationJobInput, CreateGenerationJobResult, GetGenerationStatusResult,
} from '@/types';

const SYNTHESIA_API = 'https://api.synthesia.io/v2';

function synthesiaHeaders() {
  return {
    'Authorization': process.env.SYNTHESIA_API_KEY!,
    'Content-Type':  'application/json',
  };
}

async function synthFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${SYNTHESIA_API}${path}`, {
    ...options,
    headers: { ...synthesiaHeaders(), ...(options?.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Synthesia API error ${res.status}: ${body}`);
  }
  return res.json();
}

// ─── Avatar Provider ─────────────────────────────────────────────

export const synthesiaAvatarProvider: AvatarProvider = {
  name: 'synthesia',

  async createAvatar(input: CreateAvatarInput): Promise<CreateAvatarResult> {
    // Synthesia Personal Avatar creation
    // https://docs.synthesia.io/reference/create-personal-avatar
    const res = await synthFetch<{
      id:     string;
      status: string;
      name:   string;
    }>('/personal_avatars', {
      method: 'POST',
      body: JSON.stringify({
        name:      `CoachTwin_${input.coachId.slice(0, 8)}`,
        videoUrl:  input.storageUrl,
        consent:   true, // Must have coach's recorded consent
      }),
    });

    return {
      providerAvatarId: res.id,
      metadata: { provider: 'synthesia', status: res.status },
    };
  },

  async getAvatarStatus(providerAvatarId: string): Promise<GetAvatarStatusResult> {
    const res = await synthFetch<{
      id:     string;
      status: string; // 'IN_PROGRESS' | 'COMPLETE' | 'FAILED'
      error?: string;
    }>(`/personal_avatars/${providerAvatarId}`);

    const statusMap: Record<string, 'processing' | 'ready' | 'failed'> = {
      IN_PROGRESS: 'processing',
      COMPLETE:    'ready',
      FAILED:      'failed',
    };

    return {
      status: statusMap[res.status] || 'processing',
      error:  res.error,
    };
  },

  async deleteAvatar(providerAvatarId: string): Promise<void> {
    await synthFetch(`/personal_avatars/${providerAvatarId}`, { method: 'DELETE' });
  },
};

// ─── Video Provider ──────────────────────────────────────────────

export const synthesiaVideoProvider: VideoProvider = {
  name: 'synthesia',

  async createGenerationJob(input: CreateGenerationJobInput): Promise<CreateGenerationJobResult> {
    const ratio = input.orientation === 'vertical' ? '9:16'
      : input.orientation === 'horizontal' ? '16:9' : '1:1';

    const script = `Let me demonstrate the ${input.exerciseName}. `
      + `Watch the form carefully and apply these cues in your training.`;

    const res = await synthFetch<{
      id:     string;
      status: string;
    }>('/videos', {
      method: 'POST',
      body: JSON.stringify({
        title:       `${input.exerciseName} - CoachTwin Demo`,
        description: `AI exercise demonstration for ${input.exerciseName}`,
        visibility:  'private',
        test:        process.env.NODE_ENV !== 'production',
        aspectRatio: ratio,
        script: {
          type:  'plain',
          input: script,
        },
        avatar: {
          avatarId:   input.providerAvatarId,
          avatarType: 'personal',
        },
        background: {
          color: input.brandColor || '#1a1a2e',
        },
      }),
    });

    return {
      providerJobId: res.id,
      metadata: { provider: 'synthesia', status: res.status },
    };
  },

  async getGenerationStatus(providerJobId: string): Promise<GetGenerationStatusResult> {
    const res = await synthFetch<{
      id:          string;
      status:      string; // 'in_progress' | 'complete' | 'failed'
      download?:   string;
      duration?:   number;
      thumbnail?:  string;
      error?:      string;
    }>(`/videos/${providerJobId}`);

    const statusMap: Record<string, 'queued' | 'processing' | 'completed' | 'failed'> = {
      in_progress: 'processing',
      complete:    'completed',
      failed:      'failed',
    };

    return {
      status:          statusMap[res.status] || 'processing',
      videoUrl:        res.download,
      thumbnailUrl:    res.thumbnail,
      durationSeconds: res.duration,
      error:           res.error,
    };
  },

  async cancelJob(providerJobId: string): Promise<void> {
    // Synthesia doesn't support cancellation mid-generation
    console.log(`[synthesia] Cancel not supported for ${providerJobId}`);
  },
};
