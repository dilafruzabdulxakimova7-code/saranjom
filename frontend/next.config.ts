import type { NextConfig } from 'next';

// Static export: the site is plain files on a CDN, so it never sleeps on a free plan.
// All data comes from Supabase (catalog, auth) and the API (everything else).
const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  poweredByHeader: false,
};

export default config;
