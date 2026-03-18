import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { TopBar } from '@/components/layout/AppShell';
import { Card, Badge } from '@/components/ui';

export default async function AdminPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') redirect('/dashboard');

  const [{ data: profiles }, { data: jobs }, { data: webhooks }] = await Promise.all([
    supabase.from('profiles').select('*, subscriptions(plan, status), avatars(status)').order('created_at', { ascending: false }).limit(20),
    supabase.from('generation_jobs').select('status').eq('status', 'completed'),
    supabase.from('webhooks').select('*').order('created_at', { ascending: false }).limit(10),
  ]);

  const totalCoaches = profiles?.length ?? 0;
  const totalVideos = jobs?.length ?? 0;

  return (
    <>
      <TopBar title="Admin Panel" subtitle="Platform overview" />
      <div className="p-8 flex flex-col gap-6 max-w-5xl">

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Total coaches', totalCoaches, '#4d9fff'],
            ['Videos generated', totalVideos, 'rgb(var(--accent))'],
            ['Webhooks (recent)', webhooks?.length ?? 0, '#22d3a0'],
            ['Active avatars', profiles?.filter((p: any) => p.avatars?.status === 'ready').length ?? 0, '#ff9a3c'],
          ].map(([label, value, color]) => (
            <Card key={label as string} className="p-5">
              <p className="text-[10px] text-[rgb(var(--text3))] uppercase tracking-wider mb-3">{label}</p>
              <p className="text-3xl font-bold" style={{ color: color as string }}>{value}</p>
            </Card>
          ))}
        </div>

        {/* Coaches table */}
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-[rgb(var(--border))]">
            <h3 className="font-semibold">Recent coaches</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[rgb(var(--border))]">
                  {['Coach', 'Plan', 'Avatar', 'Joined'].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-[10px] text-[rgb(var(--text3))] uppercase tracking-wider font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(profiles ?? []).map((p: any) => (
                  <tr key={p.id} className="border-b border-[rgb(var(--border))] last:border-0">
                    <td className="px-5 py-4">
                      <p className="font-medium">{p.full_name ?? 'Unnamed'}</p>
                      <p className="text-xs text-[rgb(var(--text3))]">{p.email}</p>
                    </td>
                    <td className="px-5 py-4 capitalize">{p.subscriptions?.plan ?? '—'}</td>
                    <td className="px-5 py-4">
                      <Badge variant={p.avatars?.status === 'ready' ? 'green' : p.avatars?.status === 'processing' ? 'orange' : 'default'}>
                        {p.avatars?.status ?? 'none'}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-[rgb(var(--text3))]">{new Date(p.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Webhooks */}
        <Card className="p-6">
          <h3 className="font-semibold mb-4">Recent webhook events</h3>
          <div className="flex flex-col gap-2">
            {(webhooks ?? []).map((w: any) => (
              <div key={w.id} className="flex items-center gap-3 px-4 py-3 bg-[rgb(var(--surface2))] rounded-xl text-sm">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${w.processed ? 'bg-green-400' : w.error ? 'bg-red-400' : 'bg-orange-400'}`} />
                <span className="font-mono flex-1 text-xs">{w.event_type}</span>
                <span className="text-[rgb(var(--text3))] text-xs">{w.provider}</span>
                <span className="text-[rgb(var(--text3))] text-xs">{new Date(w.created_at).toLocaleTimeString()}</span>
              </div>
            ))}
            {!webhooks?.length && <p className="text-sm text-[rgb(var(--text3))] text-center py-4">No webhooks yet</p>}
          </div>
        </Card>
      </div>
    </>
  );
}
