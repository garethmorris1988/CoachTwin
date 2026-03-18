// ─────────────────────────────────────────────────────────────────
// CoachTwin TypeScript Types
// ─────────────────────────────────────────────────────────────────

export type AvatarStatus = 'not_started' | 'uploaded' | 'processing' | 'ready' | 'failed';
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
export type SubscriptionStatus = 'active' | 'inactive' | 'trialing' | 'past_due' | 'cancelled';
export type PlanName = 'starter' | 'pro' | 'agency';
export type CameraAngle = 'front' | 'front_45' | 'side' | 'rear' | 'overhead';
export type Orientation = 'vertical' | 'horizontal' | 'square';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  bio: string | null;
  instagram_handle: string | null;
  avatar_url: string | null;
  role: 'coach' | 'admin';
  onboarding_complete: boolean;
  onboarding_step: number;
  created_at: string;
  updated_at: string;
}

export interface BrandingSettings {
  id: string;
  coach_id: string;
  brand_name: string | null;
  primary_color: string;
  secondary_color: string;
  logo_url: string | null;
  branding_style: 'minimal' | 'bold' | 'sport';
  watermark_enabled: boolean;
  text_overlay_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  coach_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  plan: PlanName;
  status: SubscriptionStatus;
  videos_per_month: number;
  current_period_start: string | null;
  current_period_end: string | null;
  trial_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export interface Avatar {
  id: string;
  coach_id: string;
  status: AvatarStatus;
  provider: string;
  provider_avatar_id: string | null;
  provider_metadata: Record<string, unknown> | null;
  error_message: string | null;
  ready_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AvatarUpload {
  id: string;
  coach_id: string;
  avatar_id: string | null;
  file_name: string;
  file_size: number;
  mime_type: string;
  storage_path: string;
  storage_url: string | null;
  duration_seconds: number | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  slug: string;
  primary_muscle_group: string;
  movement_pattern: string;
  equipment: string;
  default_camera_angle: CameraAngle;
  coaching_cues: string[] | null;
  description: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface GenerationJob {
  id: string;
  coach_id: string;
  avatar_id: string | null;
  exercise_id: string;
  status: JobStatus;
  camera_angle: CameraAngle;
  orientation: Orientation;
  logo_enabled: boolean;
  text_overlay_enabled: boolean;
  brand_color: string | null;
  provider: string;
  provider_job_id: string | null;
  provider_metadata: Record<string, unknown> | null;
  error_message: string | null;
  retry_count: number;
  queued_at: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  exercise?: Exercise;
  video?: GeneratedVideo;
}

export interface GeneratedVideo {
  id: string;
  coach_id: string;
  job_id: string;
  exercise_id: string;
  title: string | null;
  description: string | null;
  storage_path: string | null;
  storage_url: string | null;
  thumbnail_path: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  file_size: number | null;
  mime_type: string | null;
  tags: string[] | null;
  embed_token: string;
  view_count: number;
  download_count: number;
  created_at: string;
  updated_at: string;
  // Joined
  exercise?: Exercise;
  job?: GenerationJob;
}

// ─── Provider Types ──────────────────────────────────────────────

export interface CreateAvatarInput {
  coachId: string;
  uploadId: string;
  storageUrl: string;
}

export interface CreateAvatarResult {
  providerAvatarId: string;
  metadata?: Record<string, unknown>;
}

export interface GetAvatarStatusResult {
  status: AvatarStatus;
  metadata?: Record<string, unknown>;
  error?: string;
}

export interface CreateGenerationJobInput {
  coachId: string;
  avatarId: string;
  providerAvatarId: string;
  exerciseName: string;
  cameraAngle: CameraAngle;
  orientation: Orientation;
  logoEnabled: boolean;
  textOverlayEnabled: boolean;
  brandColor: string | null;
}

export interface CreateGenerationJobResult {
  providerJobId: string;
  metadata?: Record<string, unknown>;
}

export interface GetGenerationStatusResult {
  status: JobStatus;
  videoUrl?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  fileSizeBytes?: number;
  metadata?: Record<string, unknown>;
  error?: string;
}

// ─── API Response Types ──────────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
}

// ─── Form Types ──────────────────────────────────────────────────

export interface GenerateVideoFormData {
  exerciseId: string;
  cameraAngle: CameraAngle;
  orientation: Orientation;
  logoEnabled: boolean;
  textOverlayEnabled: boolean;
  brandColor?: string;
}

export interface OnboardingFormData {
  fullName: string;
  bio: string;
  instagramHandle: string;
  brandName: string;
  primaryColor: string;
  brandingStyle: 'minimal' | 'bold' | 'sport';
  plan: PlanName;
}
