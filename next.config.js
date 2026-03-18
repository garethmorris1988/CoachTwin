/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow embedding in iframes for video embeds
  async headers() {
    return [
      {
        source: '/embed/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'ALLOWALL' },
          { key: 'Content-Security-Policy', value: "frame-ancestors *" },
        ],
      },
    ];
  },

  // Proxy video CDN requests to avoid CORS (optional)
  async rewrites() {
    return [];
  },

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' },
      { protocol: 'https', hostname: 'storage.googleapis.com' },
      { protocol: 'https', hostname: '*.heygen.com' },
      { protocol: 'https', hostname: '*.synthesia.io' },
      { protocol: 'https', hostname: 'via.placeholder.com' },
    ],
  },

  // Reduce bundle size: only include used locales
  i18n: undefined,

  experimental: {
    // Needed for background tasks in API routes
    serverComponentsExternalPackages: ['stripe'],
  },

  // Log only errors in production
  logging: {
    fetches: { fullUrl: process.env.NODE_ENV === 'development' },
  },
};

module.exports = nextConfig;
