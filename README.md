# CoachTwin — Production Setup Guide

AI exercise video platform for fitness coaches. Generate branded exercise demonstration videos using an AI avatar trained on the coach's own footage.

---

## Quick Start (15 minutes to running)

```bash
unzip coachtwin-nextjs.zip && cd coachtwin-nextjs
npm install
cp .env.local.example .env.local
# Fill in Supabase credentials (see Phase 1 below)
npm run dev
```

Open http://localhost:3000 — the app runs with mock providers before any real credentials are set.

---

## Phase 1 — Supabase (~10 min)

1. Create project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run these files **in order**:
   ```
   supabase/migrations/001_initial_schema.sql
   supabase/migrations/002_seed_exercises.sql
   supabase/migrations/003_storage_policies.sql
   supabase/migrations/004_functions.sql
   ```
3. Go to **Settings → API** and copy:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Go to **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (change to prod URL when deploying)
   - Redirect URL: `http://localhost:3000/auth/callback`
5. Paste into `.env.local`

**Storage buckets** are created by `003_storage_policies.sql`. Verify them at Storage → Buckets:
- `avatar-uploads` (private)
- `generated-videos` (private)
- `thumbnails` (public)
- `brand-assets` (private)

---

## Phase 2 — Stripe (~10 min)

1. Create account at [stripe.com](https://stripe.com)
2. Go to **Products** and create 3 products:
   | Product | Price | Interval |
   |---------|-------|----------|
   | Starter | $49   | Monthly  |
   | Pro     | $99   | Monthly  |
   | Agency  | $249  | Monthly  |
3. Copy the `price_1...` IDs into `.env.local`:
   ```
   STRIPE_STARTER_PRICE_ID=price_1...
   STRIPE_PRO_PRICE_ID=price_1...
   STRIPE_AGENCY_PRICE_ID=price_1...
   ```
4. Copy API keys from **Developers → API keys**
5. For local webhook testing, install the [Stripe CLI](https://stripe.com/docs/stripe-cli) and run:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   # Copy the whsec_... secret it prints into STRIPE_WEBHOOK_SECRET
   ```
6. Test checkout with card `4242 4242 4242 4242`, any future date, any CVC

---

## Phase 3 — AI Provider (HeyGen recommended)

### Option A: HeyGen (recommended)
1. Apply for API access at [heygen.com/api](https://www.heygen.com/api)
2. Once approved, get API key from app.heygen.com → Settings → API
3. Set in `.env.local`:
   ```
   AVATAR_PROVIDER=heygen
   VIDEO_PROVIDER=heygen
   HEYGEN_API_KEY=your-api-key
   ```
4. Register webhook URL in HeyGen dashboard:
   ```
   https://your-domain.com/api/webhooks/heygen
   ```
5. Copy webhook secret into `HEYGEN_WEBHOOK_SECRET`

### Option B: Synthesia
1. Apply for API access at [synthesia.io/api](https://www.synthesia.io/api)
2. Set `AVATAR_PROVIDER=synthesia` and `VIDEO_PROVIDER=synthesia`
3. Register webhook at:
   ```
   https://your-domain.com/api/webhooks/synthesia
   ```

> **Note:** While waiting for provider approval, `AVATAR_PROVIDER=mock` and `VIDEO_PROVIDER=mock` gives a fully functional demo with 10s avatar training and 15s video generation simulated locally.

---

## Phase 4 — Email (Resend, ~5 min)

1. Create account at [resend.com](https://resend.com)
2. Verify your sending domain
3. Create API key → copy to `RESEND_API_KEY`
4. Set `EMAIL_FROM=Your Name <you@yourdomain.com>`
5. Set `EMAIL_SKIP_SEND=false` in production

Emails sent:
- `welcome` — on signup
- `subscription_started` — after Stripe checkout
- `trial_ending` — 3 days before trial ends (Stripe event)
- `payment_failed` — on payment failure
- `avatar_ready` — when avatar training completes
- `video_ready` — when each video is generated

---

## Phase 5 — Deploy to Vercel (~10 min)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variables
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel env add STRIPE_SECRET_KEY
vercel env add STRIPE_WEBHOOK_SECRET
vercel env add NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
vercel env add STRIPE_STARTER_PRICE_ID
vercel env add STRIPE_PRO_PRICE_ID
vercel env add STRIPE_AGENCY_PRICE_ID
vercel env add NEXT_PUBLIC_APP_URL       # your Vercel URL
vercel env add AVATAR_PROVIDER           # mock or heygen
vercel env add VIDEO_PROVIDER            # mock or heygen
vercel env add HEYGEN_API_KEY            # if using HeyGen
vercel env add HEYGEN_WEBHOOK_SECRET     # if using HeyGen
vercel env add RESEND_API_KEY
vercel env add EMAIL_FROM
vercel env add CRON_SECRET               # random string to protect cron endpoint

# Redeploy with env vars
vercel --prod
```

After deploying:
1. Update Supabase **Site URL** and **Redirect URL** to your Vercel domain
2. Update Stripe webhook endpoint to `https://your-domain.vercel.app/api/webhooks/stripe`
3. Update HeyGen/Synthesia webhook to `https://your-domain.vercel.app/api/webhooks/heygen`

The email worker cron (`vercel.json`) runs every minute automatically on Vercel Pro+. On the free tier, call `/api/email/send` from a cron service like Upstash or Render Cron.

---

## Architecture

```
app/
├── (marketing)/           Landing page
├── (auth)/                Login, signup, callback
│   └── auth/callback/     Supabase OAuth callback
├── (app)/                 Protected app (requires auth)
│   ├── dashboard/         Analytics + quick actions
│   ├── avatar/            Upload footage, track status
│   ├── generate/          Select exercise + options → queue job
│   ├── library/           View, download, embed videos
│   ├── account/           Profile + Stripe billing
│   └── admin/             Platform analytics (admin role only)
├── api/
│   ├── avatars/           Upload record + trigger processing
│   ├── jobs/              Create/list/retry generation jobs
│   ├── videos/            List generated videos
│   ├── checkout/          Stripe checkout session
│   ├── portal/            Stripe billing portal
│   ├── email/send/        Email worker (cron)
│   └── webhooks/
│       ├── stripe/        Subscription lifecycle
│       ├── heygen/        Avatar + video completion
│       └── synthesia/     Avatar + video completion
├── embed/[token]/         Public video embed (iframeable)

lib/
├── providers/
│   ├── index.ts           Provider registry + mock
│   ├── heygen.ts          HeyGen implementation
│   └── synthesia.ts       Synthesia implementation
├── stripe.ts              Checkout + portal + helpers
├── email.ts               Resend + template renderer
└── supabase/              Client + server + admin clients

supabase/migrations/
├── 001_initial_schema.sql  Tables, RLS, triggers, functions
├── 002_seed_exercises.sql  50 exercises
├── 003_storage_policies.sql Bucket setup + policies
└── 004_functions.sql       View counts, platform stats
```

---

## Provider Switching

Switch AI providers by changing two env vars — no code changes needed:

```bash
# Mock (default, for development)
AVATAR_PROVIDER=mock
VIDEO_PROVIDER=mock

# HeyGen (recommended for production)
AVATAR_PROVIDER=heygen
VIDEO_PROVIDER=heygen

# Synthesia
AVATAR_PROVIDER=synthesia
VIDEO_PROVIDER=synthesia
```

To add a new provider, implement the `AvatarProvider` and `VideoProvider` interfaces in `lib/providers/` and register them in `lib/providers/index.ts`.

---

## Video Embed

Every generated video gets a unique embed token. Embed URL:
```
https://your-domain.com/embed/<embed_token>
```

The embed page is iframeable (`X-Frame-Options: ALLOWALL`) and increments view counts.

---

## Admin Access

Set a user's role to `admin` in Supabase:
```sql
update profiles set role = 'admin' where email = 'you@example.com';
```

Admin users see the `/admin` panel in the sidebar with platform-wide stats.
