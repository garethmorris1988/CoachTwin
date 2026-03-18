import type {
  CreateAvatarInput, CreateAvatarResult, GetAvatarStatusResult,
  CreateGenerationJobInput, CreateGenerationJobResult, GetGenerationStatusResult,
} from '@/types';

export interface AvatarProvider {
  name: string;
  createAvatar(input: CreateAvatarInput): Promise<CreateAvatarResult>;
  getAvatarStatus(providerAvatarId: string): Promise<GetAvatarStatusResult>;
  deleteAvatar(providerAvatarId: string): Promise<void>;
}

export interface VideoProvider {
  name: string;
  createGenerationJob(input: CreateGenerationJobInput): Promise<CreateGenerationJobResult>;
  getGenerationStatus(providerJobId: string): Promise<GetGenerationStatusResult>;
  cancelJob(providerJobId: string): Promise<void>;
}

const MOCK_DELAY = parseInt(process.env.MOCK_PROVIDER_DELAY || '1500', 10);
const AVATAR_READY_DELAY = 10_000;
const JOB_COMPLETE_DELAY = 15_000;

const mockAvatarState = new Map<string, { status: string }>();
const mockJobState    = new Map<string, { status: string }>();

function delay(ms: number) { return new Promise<void>(r => setTimeout(r, ms)); }

export const mockAvatarProvider: AvatarProvider = {
  name: 'mock',
  async createAvatar(input: CreateAvatarInput): Promise<CreateAvatarResult> {
    await delay(MOCK_DELAY);
    const id = `mock_avatar_${Date.now()}_${input.coachId.slice(0, 6)}`;
    mockAvatarState.set(id, { status: 'processing' });
    setTimeout(() => mockAvatarState.set(id, { status: 'ready' }), AVATAR_READY_DELAY);
    return { providerAvatarId: id, metadata: { provider: 'mock' } };
  },
  async getAvatarStatus(id: string): Promise<GetAvatarStatusResult> {
    await delay(100);
    const state = mockAvatarState.get(id);
    if (!state) return { status: 'failed', error: 'Not found in mock state' };
    return { status: state.status as any };
  },
  async deleteAvatar(id: string): Promise<void> {
    mockAvatarState.delete(id);
  },
};

export const mockVideoProvider: VideoProvider = {
  name: 'mock',
  async createGenerationJob(input: CreateGenerationJobInput): Promise<CreateGenerationJobResult> {
    await delay(MOCK_DELAY);
    const id = `mock_job_${Date.now()}_${input.coachId.slice(0, 6)}`;
    mockJobState.set(id, { status: 'processing' });
    setTimeout(() => mockJobState.set(id, { status: 'completed' }), JOB_COMPLETE_DELAY);
    return { providerJobId: id, metadata: { provider: 'mock', exercise: input.exerciseName } };
  },
  async getGenerationStatus(id: string): Promise<GetGenerationStatusResult> {
    await delay(100);
    const state = mockJobState.get(id);
    if (!state) return { status: 'failed', error: 'Not found in mock state' };
    if (state.status === 'completed') {
      return {
        status: 'completed',
        videoUrl: `https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4`,
        thumbnailUrl: `https://via.placeholder.com/720x1280/1a1a2e/d4f53c?text=Exercise+Demo`,
        durationSeconds: 45,
        fileSizeBytes: 12_500_000,
      };
    }
    return { status: state.status as any };
  },
  async cancelJob(id: string): Promise<void> {
    mockJobState.set(id, { status: 'cancelled' });
  },
};

function loadAvatarProvider(name: string): AvatarProvider {
  switch (name) {
    case 'heygen': {
      const { heygenAvatarProvider } = require('./heygen');
      return heygenAvatarProvider;
    }
    case 'synthesia': {
      const { synthesiaAvatarProvider } = require('./synthesia');
      return synthesiaAvatarProvider;
    }
    default:
      return mockAvatarProvider;
  }
}

function loadVideoProvider(name: string): VideoProvider {
  switch (name) {
    case 'heygen': {
      const { heygenVideoProvider } = require('./heygen');
      return heygenVideoProvider;
    }
    case 'synthesia': {
      const { synthesiaVideoProvider } = require('./synthesia');
      return synthesiaVideoProvider;
    }
    default:
      return mockVideoProvider;
  }
}

export function getAvatarProvider(): AvatarProvider {
  const name = process.env.AVATAR_PROVIDER || 'mock';
  try { return loadAvatarProvider(name); }
  catch (err) {
    console.error(`Failed to load avatar provider "${name}":`, err);
    return mockAvatarProvider;
  }
}

export function getVideoProvider(): VideoProvider {
  const name = process.env.VIDEO_PROVIDER || 'mock';
  try { return loadVideoProvider(name); }
  catch (err) {
    console.error(`Failed to load video provider "${name}":`, err);
    return mockVideoProvider;
  }
}

export function getConfiguredProviders(): { avatar: string; video: string } {
  return {
    avatar: process.env.AVATAR_PROVIDER || 'mock',
    video:  process.env.VIDEO_PROVIDER  || 'mock',
  };
}
