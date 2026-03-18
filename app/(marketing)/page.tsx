import Link from 'next/link';

const FEATURES = [
  { icon: '◉', title: 'Your AI Avatar', desc: 'Train once on 2–3 minutes of footage. Generate unlimited exercise demos with your face, your form.', color: 'rgb(var(--accent))' },
  { icon: '⚡', title: 'Instant Generation', desc: 'Select an exercise, configure options, submit. Branded video ready in minutes — not hours of filming.', color: '#4d9fff' },
  { icon: '⊞', title: 'Video Library', desc: 'Organise, tag, filter, and distribute your full exercise library. Share embed links directly with clients.', color: '#22d3a0' },
  { icon: '✦', title: 'Brand Everything', desc: 'Your logo, colours, and text overlays on every video. Looks like you filmed a professional shoot.', color: '#ff9a3c' },
  { icon: '◈', title: 'Scale Your Content', desc: 'Serve hundreds of clients with personalised exercise libraries. One avatar. Infinite programmes.', color: '#b088ff' },
  { icon: '⬡', title: 'Built for Coaches', desc: 'Not a generic video tool. Designed specifically for online fitness coaching businesses at scale.', color: 'rgb(var(--accent))' },
];

const PLANS = [
  { name: 'Starter', price: 49, videos: 25, features: ['25 videos/month', '1 AI avatar', 'Basic analytics', 'Email support'] },
  { name: 'Pro', price: 99, videos: 100, popular: true, features: ['100 videos/month', '3 AI avatars', 'Advanced analytics', 'Priority support', 'Custom branding'] },
  { name: 'Agency', price: 249, videos: 500, features: ['500 videos/month', 'Unlimited avatars', 'White-label', 'API access', 'Dedicated account manager'] },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[rgb(var(--bg))] text-[rgb(var(--text))]">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-12 h-16 border-b border-transparent bg-transparent backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[rgb(var(--accent))] rounded-lg flex items-center justify-center text-black font-bold">⚡</div>
          <span className="font-bold tracking-tight">CoachTwin</span>
        </div>
        <div className="flex items-center gap-6">
          <Link href="#pricing" className="text-sm text-[rgb(var(--text2))] hover:text-[rgb(var(--text))] transition-colors no-underline">Pricing</Link>
          <Link href="/login" className="text-sm text-[rgb(var(--text2))] hover:text-[rgb(var(--text))] transition-colors no-underline">Sign in</Link>
          <Link href="/signup" className="bg-[rgb(var(--accent))] text-black text-sm font-medium px-4 py-2 rounded-lg hover:opacity-90 transition-opacity no-underline">
            Start free trial
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-40 pb-24 px-12 max-w-5xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-full px-4 py-1.5 text-xs font-medium text-[rgb(var(--accent))] uppercase tracking-widest mb-10">
          AI-Powered Exercise Demonstrations
        </div>
        <h1 className="font-serif text-[clamp(52px,7vw,88px)] leading-[1.03] tracking-tight mb-6">
          Your face. Every<br />
          <span className="italic text-[rgb(var(--accent))]">exercise video.</span>
        </h1>
        <p className="text-lg text-[rgb(var(--text2))] max-w-[480px] mx-auto leading-relaxed mb-10">
          Create professional, branded exercise demonstration videos at scale using your AI avatar.
          No filming. No editing. No studio.
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Link href="/signup" className="bg-[rgb(var(--accent))] text-black font-semibold px-7 py-3.5 rounded-xl text-base hover:opacity-90 transition-opacity no-underline">
            Get started free
          </Link>
          <Link href="#pricing" className="bg-[rgb(var(--surface))] border border-[rgb(var(--border))] text-[rgb(var(--text))] font-medium px-7 py-3.5 rounded-xl text-base hover:border-[rgb(var(--border2))] transition-colors no-underline">
            View pricing
          </Link>
        </div>
        <p className="text-xs text-[rgb(var(--text3))] mt-4">No credit card required · 14-day free trial · Cancel anytime</p>
      </section>

      {/* Stats */}
      <div className="border-y border-[rgb(var(--border))] bg-[rgb(var(--surface))] py-8 px-12">
        <div className="flex justify-center gap-16 flex-wrap max-w-3xl mx-auto">
          {[['2,400+','Coaches'],['1.2M','Videos generated'],['30 min','Avg. setup'],['4.9/5','Rating']].map(([n,l]) => (
            <div key={l} className="text-center">
              <div className="text-3xl font-bold tracking-tight mb-1">{n}</div>
              <div className="text-xs text-[rgb(var(--text3))]">{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Features */}
      <section className="py-24 px-12 max-w-5xl mx-auto">
        <h2 className="font-serif text-[44px] tracking-tight text-center mb-4">
          Built for serious <span className="italic">coaching businesses</span>
        </h2>
        <p className="text-center text-[rgb(var(--text2))] mb-16">Everything you need to produce and distribute exercise content at scale.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(f => (
            <div key={f.title} className="bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-xl p-7 flex flex-col gap-4 hover:border-[rgb(var(--border2))] transition-colors">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl" style={{ background: f.color + '18', color: f.color }}>{f.icon}</div>
              <div>
                <h3 className="font-semibold mb-2">{f.title}</h3>
                <p className="text-sm text-[rgb(var(--text2))] leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-24 px-12 max-w-5xl mx-auto">
        <h2 className="font-serif text-[44px] tracking-tight text-center mb-4">Simple, transparent <span className="italic">pricing</span></h2>
        <p className="text-center text-[rgb(var(--text2))] mb-16">Start free. Scale as your business grows.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PLANS.map(p => (
            <div key={p.name} className={`rounded-2xl p-8 flex flex-col gap-6 relative ${p.popular ? 'bg-[rgb(var(--surface))] border-2 border-[rgb(var(--accent))]' : 'bg-[rgb(var(--surface))] border border-[rgb(var(--border))]'}`}>
              {p.popular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[rgb(var(--accent))] text-black text-[10px] font-bold px-4 py-1 rounded-full uppercase tracking-wider whitespace-nowrap">
                  Most Popular
                </div>
              )}
              <div>
                <div className="font-semibold text-base mb-2">{p.name}</div>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight">${p.price}</span>
                  <span className="text-sm text-[rgb(var(--text3))]">/mo</span>
                </div>
                <p className="text-sm text-[rgb(var(--text2))] mt-1">{p.videos} videos per month</p>
              </div>
              <ul className="flex flex-col gap-2.5 flex-1">
                {p.features.map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-[rgb(var(--text2))]">
                    <span className="text-green-400 text-xs">✓</span>{f}
                  </li>
                ))}
              </ul>
              <Link href="/signup" className={`w-full text-center py-3 rounded-xl font-medium text-sm no-underline transition-opacity hover:opacity-90 ${p.popular ? 'bg-[rgb(var(--accent))] text-black' : 'bg-[rgb(var(--surface2))] border border-[rgb(var(--border))] text-[rgb(var(--text))]'}`}>
                Get started
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-12 mb-24 bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-2xl p-16 text-center">
        <h2 className="font-serif text-[44px] tracking-tight mb-4">Ready to scale your <span className="italic text-[rgb(var(--accent))]">content?</span></h2>
        <p className="text-[rgb(var(--text2))] mb-10 text-base">Join 2,400+ coaches creating professional exercise videos with their AI avatar.</p>
        <Link href="/signup" className="bg-[rgb(var(--accent))] text-black font-semibold px-9 py-4 rounded-xl text-base hover:opacity-90 transition-opacity no-underline">
          Start your free trial →
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-[rgb(var(--border))] py-8 px-12 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-[rgb(var(--accent))] rounded-md flex items-center justify-center text-black text-xs font-bold">⚡</div>
          <span className="font-semibold text-sm">CoachTwin</span>
        </div>
        <p className="text-xs text-[rgb(var(--text3))]">© 2025 CoachTwin. All rights reserved.</p>
        <div className="flex gap-5 text-xs text-[rgb(var(--text3))]">
          <a href="#" className="hover:text-[rgb(var(--text))] no-underline transition-colors">Privacy</a>
          <a href="#" className="hover:text-[rgb(var(--text))] no-underline transition-colors">Terms</a>
          <a href="#" className="hover:text-[rgb(var(--text))] no-underline transition-colors">Support</a>
        </div>
      </footer>
    </div>
  );
}
