// Public embed page — served in iframes
// URL: /embed/:token
import { createAdminClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function EmbedPage({ params }: { params: { token: string } }) {
  const supabase = createAdminClient();

  const { data: video } = await supabase
    .from('generated_videos')
    .select('*, exercise:exercises(name), coach:profiles(full_name)')
    .eq('embed_token', params.token)
    .single();

  if (!video) notFound();

  // Increment view count
  try { await supabase.rpc('increment_view_count', { p_video_id: video.id }); } catch {}

  const coachName = (video as any).coach?.full_name || 'Coach';
  const exerciseName = (video as any).exercise?.name || video.title || 'Exercise Demo';

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{exerciseName} — {coachName}</title>
        <style>{`
          * { margin:0; padding:0; box-sizing:border-box; }
          body { background:#000; display:flex; align-items:center; justify-content:center; min-height:100vh; font-family:system-ui,sans-serif; }
          .container { width:100%; max-width:400px; position:relative; }
          video { width:100%; display:block; border-radius:8px; }
          .overlay { position:absolute; bottom:16px; left:16px; right:16px; display:flex; align-items:center; justify-content:space-between; }
          .label { background:rgba(0,0,0,.6); color:#fff; font-size:12px; padding:5px 10px; border-radius:100px; backdrop-filter:blur(4px); }
          .brand { background:rgba(0,0,0,.6); color:#d4f53c; font-size:11px; font-weight:600; padding:5px 10px; border-radius:100px; backdrop-filter:blur(4px); }
          .placeholder { aspect-ratio:9/16; background:linear-gradient(145deg,#111,#1a1a2e); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; color:#fff; border-radius:8px; }
          .placeholder-icon { font-size:48px; opacity:.4; }
          .placeholder-text { font-size:14px; opacity:.5; }
        `}</style>
      </head>
      <body>
        <div className="container">
          {video.storage_url ? (
            <>
              <video
                src={video.storage_url}
                poster={video.thumbnail_url || undefined}
                controls
                playsInline
                autoPlay={false}
                preload="metadata"
              />
              <div className="overlay">
                <span className="label">{exerciseName}</span>
                <span className="brand">⚡ {coachName}</span>
              </div>
            </>
          ) : (
            <div className="placeholder">
              <div className="placeholder-icon">🎬</div>
              <div className="placeholder-text">{exerciseName}</div>
              <div className="placeholder-text" style={{fontSize:'11px'}}>by {coachName}</div>
            </div>
          )}
        </div>
      </body>
    </html>
  );
}
