'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useAppContext } from '@/components/providers/AppProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Button, Card, Input, Textarea, Select } from '@/components/ui';
import { cn } from '@/utils/cn';

const STEPS = [
  'Welcome',
  'Your profile',
  'Brand setup',
  'Avatar instructions',
  'Upload footage',
  'Choose plan',
  'Done!',
];

const PLANS = [
  { id: 'starter', name: 'Starter', price: 49, videos: 25 },
  { id: 'pro', name: 'Pro', price: 99, videos: 100, popular: true },
  { id: 'agency', name: 'Agency', price: 249, videos: 500 },
];

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();
  const { profile, refreshProfile } = useAppContext();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [bio, setBio] = useState('');
  const [brandName, setBrandName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#e8ff47');
  const [brandingStyle, setBrandingStyle] = useState('minimal');
  const [plan, setPlan] = useState('pro');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploaded, setUploaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const next = () => setStep(s => s + 1);
  const back = () => setStep(s => s - 1);

  const simulateUpload = async () => {
    setUploading(true);
    for (let i = 0; i <= 100; i += 5) {
      await new Promise(r => setTimeout(r, 80));
      setUploadProgress(i);
    }
    setUploaded(true);
    setUploading(false);
    toast({ title: 'Footage uploaded!', description: 'Your avatar will be processed in 2–4 hours.', variant: 'success' });
  };

  const finish = async () => {
    setSaving(true);
    const userId = (await supabase.auth.getUser()).data.user?.id;
    if (!userId) return;

    await Promise.all([
      supabase.from('profiles').update({ full_name: fullName, bio, onboarding_complete: true }).eq('id', userId),
      supabase.from('branding_settings').upsert({ coach_id: userId, brand_name: brandName, primary_color: primaryColor, branding_style: brandingStyle }, { onConflict: 'coach_id' }),
    ]);

    await refreshProfile();
    router.push('/dashboard');
  };

  const stepContent = [
    // Step 0: Welcome
    <div className="text-center py-6">
      <div className="text-6xl mb-6">⚡</div>
      <h2 className="font-serif text-4xl mb-4">Welcome to <span className="italic text-[rgb(var(--accent))]">CoachTwin</span></h2>
      <p className="text-[rgb(var(--text2))] text-base leading-relaxed max-w-md mx-auto mb-8">
        In the next few minutes, set up your profile, configure your brand, and get ready to create your first AI exercise video.
      </p>
      <div className="grid grid-cols-3 gap-4 max-w-sm mx-auto">
        {[['5 min', 'Setup time'], ['2–4 hrs', 'Avatar ready'], ['∞', 'Videos possible']].map(([n, l]) => (
          <Card key={n} className="p-4 text-center">
            <p className="text-xl font-bold text-[rgb(var(--accent))]">{n}</p>
            <p className="text-xs text-[rgb(var(--text3))] mt-1">{l}</p>
          </Card>
        ))}
      </div>
    </div>,

    // Step 1: Profile
    <div className="flex flex-col gap-4">
      <Input label="Full name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Alex Johnson" required />
      <Textarea label="Bio" value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell your clients about your coaching philosophy..." />
    </div>,

    // Step 2: Brand
    <div className="flex flex-col gap-4">
      <Input label="Brand / Business name" value={brandName} onChange={e => setBrandName(e.target.value)} placeholder="Alex Fitness Co." />
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-[rgb(var(--text2))] uppercase tracking-wide">Primary brand colour</label>
        <div className="flex items-center gap-3">
          <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)}
            className="w-12 h-12 p-1 rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--surface2))] cursor-pointer" />
          <span className="text-sm font-mono text-[rgb(var(--text2))]">{primaryColor}</span>
        </div>
      </div>
      <Select label="Branding style" value={brandingStyle} onChange={e => setBrandingStyle(e.target.value)}
        options={[
          { value: 'minimal', label: 'Minimal — clean, understated' },
          { value: 'bold', label: 'Bold — high contrast, impactful' },
          { value: 'sport', label: 'Sport — dynamic, energetic' },
        ]} />
    </div>,

    // Step 3: Avatar instructions
    <div className="flex flex-col gap-4">
      <p className="text-[rgb(var(--text2))] text-sm leading-relaxed">To create your AI avatar, we need 2–3 minutes of clear footage of you coaching:</p>
      {[
        ['Lighting', 'Well-lit, preferably natural light. Avoid harsh shadows on your face.'],
        ['Background', 'Plain, neutral wall. Clear contrast with your clothing.'],
        ['Movement', 'Walk through 5–6 exercises at normal pace. Speak your coaching cues aloud.'],
        ['Duration', '2–3 minutes minimum for best quality. More is better.'],
      ].map(([t, d]) => (
        <div key={t} className="flex gap-3">
          <div className="w-1.5 h-1.5 rounded-full bg-[rgb(var(--accent))] mt-2 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium">{t}</p>
            <p className="text-xs text-[rgb(var(--text2))] mt-0.5">{d}</p>
          </div>
        </div>
      ))}
    </div>,

    // Step 4: Upload
    <div className="flex flex-col gap-4">
      {!uploaded ? (
        <>
          <div
            onClick={!uploading ? simulateUpload : undefined}
            className={cn(
              'border-2 border-dashed rounded-xl p-12 text-center',
              uploading ? 'border-[rgb(var(--accent))]/30 cursor-default' : 'border-[rgb(var(--border2))] cursor-pointer hover:border-[rgb(var(--accent))]/50 transition-colors'
            )}>
            {uploading ? (
              <div>
                <div className="text-3xl animate-spin mb-4">⟳</div>
                <p className="font-medium mb-4">Uploading...</p>
                <div className="h-1.5 bg-[rgb(var(--surface3))] rounded-full max-w-xs mx-auto overflow-hidden">
                  <div className="h-full bg-[rgb(var(--accent))] rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                </div>
                <p className="text-xs text-[rgb(var(--text3))] mt-2">{uploadProgress}%</p>
              </div>
            ) : (
              <>
                <div className="text-4xl mb-3 opacity-30">⬆</div>
                <p className="font-semibold mb-1">Click to upload footage</p>
                <p className="text-xs text-[rgb(var(--text3))]">MP4 or MOV · Max 2 GB · Min 2 minutes</p>
              </>
            )}
          </div>
          {!uploading && (
            <Button variant="ghost" size="sm" className="self-center" onClick={next}>Skip for now →</Button>
          )}
        </>
      ) : (
        <Card className="p-5 bg-green-500/5 border-green-500/20">
          <div className="flex items-center gap-3">
            <span className="text-green-400 text-xl">✓</span>
            <div>
              <p className="font-medium">Footage uploaded</p>
              <p className="text-sm text-[rgb(var(--text2))]">Avatar processing queued · Est. 2–4 hours</p>
            </div>
          </div>
        </Card>
      )}
    </div>,

    // Step 5: Plan
    <div className="flex flex-col gap-3">
      {PLANS.map(p => (
        <div key={p.id} onClick={() => setPlan(p.id)}
          className={cn(
            'border rounded-xl p-4 cursor-pointer flex items-center justify-between transition-all duration-150',
            plan === p.id ? 'border-[rgb(var(--accent))] bg-[rgb(var(--accent))]/5' : 'border-[rgb(var(--border))] bg-[rgb(var(--surface2))] hover:border-[rgb(var(--border2))]'
          )}>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold">{p.name}</span>
              {p.popular && <span className="text-[10px] bg-[rgb(var(--accent))]/10 text-[rgb(var(--accent))] border border-[rgb(var(--accent))]/20 px-2 py-0.5 rounded-full uppercase font-bold tracking-wide">Popular</span>}
            </div>
            <p className="text-sm text-[rgb(var(--text2))]">{p.videos} videos/month</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold">${p.price}</p>
            <p className="text-xs text-[rgb(var(--text3))]">/month</p>
          </div>
        </div>
      ))}
      <p className="text-xs text-[rgb(var(--text3))] text-center">14-day free trial. No credit card required now.</p>
    </div>,

    // Step 6: Done
    <div className="text-center py-6">
      <div className="w-16 h-16 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center text-3xl mx-auto mb-5">✓</div>
      <h2 className="font-serif text-4xl mb-3">You're <span className="italic text-[rgb(var(--accent))]">ready!</span></h2>
      <p className="text-[rgb(var(--text2))] mb-8 max-w-sm mx-auto leading-relaxed">
        Your account is set up. Head to your dashboard to explore the platform.
      </p>
    </div>,
  ];

  return (
    <div className="min-h-screen bg-[rgb(var(--bg))] flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        {/* Step indicators */}
        <div className="flex items-center gap-2 justify-center mb-8 flex-wrap">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div onClick={() => i < step && setStep(i)}
                className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold border transition-all duration-200',
                  i < step ? 'bg-green-500/10 border-green-500/30 text-green-400 cursor-pointer' :
                  i === step ? 'bg-[rgb(var(--accent))] border-[rgb(var(--accent))] text-black' :
                  'bg-[rgb(var(--surface2))] border-[rgb(var(--border))] text-[rgb(var(--text3))]'
                )}>
                {i < step ? '✓' : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div className={cn('w-5 h-px flex-shrink-0', i < step ? 'bg-green-500/40' : 'bg-[rgb(var(--border))]')} />
              )}
            </div>
          ))}
        </div>

        <Card className="p-8">
          <div className="mb-6">
            <p className="text-xs text-[rgb(var(--text3))] uppercase tracking-wider mb-1">Step {step + 1} of {STEPS.length}</p>
            <h2 className="text-xl font-bold">{STEPS[step]}</h2>
          </div>

          <div key={step}>{stepContent[step]}</div>

          <div className="flex justify-between mt-8 gap-3">
            {step > 0 ? (
              <Button variant="secondary" onClick={back}>← Back</Button>
            ) : <div />}
            {step < STEPS.length - 1 ? (
              <Button onClick={next}>
                {step === 4 && !uploaded ? 'Skip →' : 'Continue →'}
              </Button>
            ) : (
              <Button onClick={finish} loading={saving}>Go to Dashboard →</Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
