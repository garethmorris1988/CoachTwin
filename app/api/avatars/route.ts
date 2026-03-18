import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAvatarProvider } from '@/lib/providers';
import { enqueueEmail } from '@/lib/email';

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { fileName, fileSize, mimeType, storagePath, storageUrl } = body;

  // Validate
  const allowedTypes = ['video/mp4', 'video/quicktime', 'video/webm'];
  if (!allowedTypes.includes(mimeType)) {
    return NextResponse.json({ error: 'Only MP4, MOV, or WebM files are supported' }, { status: 400 });
  }
  if (fileSize > 2 * 1024 * 1024 * 1024) {
    return NextResponse.json({ error: 'File must be under 2 GB' }, { status: 400 });
  }
  if (!storagePath || !fileName) {
    return NextResponse.json({ error: 'storagePath and fileName are required' }, { status: 400 });
  }

  // Get or create avatar record
  let { data: avatar } = await supabase
    .from('avatars')
    .select('*')
    .eq('coach_id', user.id)
    .single();

  if (!avatar) {
    const { data: newAvatar, error } = await supabase
      .from('avatars')
      .insert({ coach_id: user.id, status: 'not_started', provider: process.env.AVATAR_PROVIDER || 'mock' })
      .select()
      .single();
    if (error || !newAvatar) {
      return NextResponse.json({ error: 'Failed to create avatar record' }, { status: 500 });
    }
    avatar = newAvatar;
  }

  // Create upload record
  const { data: upload, error: uploadError } = await supabase
    .from('avatar_uploads')
    .insert({
      coach_id:     user.id,
      avatar_id:    avatar.id,
      file_name:    fileName,
      file_size:    fileSize,
      mime_type:    mimeType,
      storage_path: storagePath,
      storage_url:  storageUrl || null,
      status:       'pending',
    })
    .select()
    .single();

  if (uploadError || !upload) {
    return NextResponse.json({ error: 'Failed to create upload record' }, { status: 500 });
  }

  // Mark avatar as uploaded
  await supabase.from('avatars').update({ status: 'uploaded' }).eq('id', avatar.id);
  await supabase.from('avatar_uploads').update({ status: 'processing' }).eq('id', upload.id);

  // Process asynchronously
  processAvatar({ userId: user.id, avatarId: avatar.id, uploadId: upload.id, storageUrl: storageUrl || '' });

  return NextResponse.json({ data: { upload, avatar: { ...avatar, status: 'uploaded' } } }, { status: 201 });
}

async function processAvatar({
  userId, avatarId, uploadId, storageUrl,
}: {
  userId: string; avatarId: string; uploadId: string; storageUrl: string;
}) {
  // Use admin client for background work (not in request context)
  const { createAdminClient } = await import('@/lib/supabase/server');
  const supabase = createAdminClient();

  try {
    const provider = getAvatarProvider();
    await supabase.from('avatars').update({ status: 'processing', provider: provider.name }).eq('id', avatarId);

    const result = await provider.createAvatar({ coachId: userId, uploadId, storageUrl });

    await supabase.from('avatars').update({
      provider_avatar_id: result.providerAvatarId,
      provider_metadata:  result.metadata as any,
    }).eq('id', avatarId);

    // Poll for completion
    let attempts = 0;
    const maxAttempts = 360; // 30 min at 5s intervals
    const poll = setInterval(async () => {
      attempts++;
      if (attempts > maxAttempts) {
        clearInterval(poll);
        await supabase.from('avatars').update({
          status: 'failed', error_message: 'Processing timeout after 30 minutes',
        }).eq('id', avatarId);
        return;
      }

      try {
        const status = await provider.getAvatarStatus(result.providerAvatarId);
        if (status.status === 'ready') {
          clearInterval(poll);
          await supabase.from('avatars').update({
            status: 'ready',
            ready_at: new Date().toISOString(),
            provider_metadata: status.metadata as any,
          }).eq('id', avatarId);
          await supabase.from('avatar_uploads').update({ status: 'completed' }).eq('id', uploadId);

          // Email notification
          const { data: profile } = await supabase.from('profiles').select('email,full_name').eq('id', userId).single();
          if (profile) {
            await enqueueEmail(supabase, {
              coachId:  userId,
              toEmail:  profile.email,
              template: 'avatar_ready',
              payload:  { name: profile.full_name || 'Coach' },
            });
          }
        } else if (status.status === 'failed') {
          clearInterval(poll);
          await supabase.from('avatars').update({
            status: 'failed', error_message: status.error || 'Provider error',
          }).eq('id', avatarId);
          await supabase.from('avatar_uploads').update({ status: 'failed', error_message: status.error }).eq('id', uploadId);
        }
      } catch (pollErr) {
        console.error('Avatar poll error:', pollErr);
      }
    }, 5000);

  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await supabase.from('avatars').update({ status: 'failed', error_message: message }).eq('id', avatarId);
    await supabase.from('avatar_uploads').update({ status: 'failed', error_message: message }).eq('id', uploadId);
  }
}

export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: avatar } = await supabase
    .from('avatars')
    .select('*, avatar_uploads(*)')
    .eq('coach_id', user.id)
    .single();

  return NextResponse.json({ data: avatar });
}

export async function DELETE() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: avatar } = await supabase.from('avatars').select('*').eq('coach_id', user.id).single();
  if (!avatar) return NextResponse.json({ error: 'No avatar found' }, { status: 404 });

  // Delete from provider
  try {
    if (avatar.provider_avatar_id) {
      const provider = getAvatarProvider();
      await provider.deleteAvatar(avatar.provider_avatar_id);
    }
  } catch (err) {
    console.error('Provider delete error (non-fatal):', err);
  }

  await supabase.from('avatars').update({
    status: 'not_started',
    provider_avatar_id: null,
    provider_metadata: null,
    error_message: null,
    ready_at: null,
  }).eq('id', avatar.id);

  // Clean up storage (best effort)
  const { data: uploads } = await supabase.from('avatar_uploads').select('storage_path').eq('avatar_id', avatar.id);
  for (const upload of uploads || []) {
    await supabase.storage.from('avatar-uploads').remove([upload.storage_path]);
  }
  await supabase.from('avatar_uploads').delete().eq('avatar_id', avatar.id);

  return NextResponse.json({ success: true });
}
