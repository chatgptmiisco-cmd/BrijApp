import type { NextConfig } from 'next';

// Production: static export, the whole site is plain HTML, CSS and JS, deployable to any static host.
// The admin console (built into public/admin by scripts/sync-admin.mjs) is copied into out/admin and served at /admin.
// Development: `next dev` does not serve folder index files from public/, so /admin and every admin page address are
// rewritten to its index.html there. Real files in public/admin (assets, art) win over these rewrites.
const dev = process.env.NODE_ENV === 'development';
const adminRewrites = [
  { source: '/admin', destination: '/admin/index.html' },
  { source: '/admin/', destination: '/admin/index.html' },
  { source: '/admin/:path*', destination: '/admin/index.html' },
];
const config: NextConfig = {
  ...(dev ? {} : { output: 'export' as const }),
  trailingSlash: true,
  images: { unoptimized: true }, // artwork is pre-sized webp; no image server is needed
  reactStrictMode: true,
  ...(dev ? { rewrites: async () => adminRewrites } : {}),
};
export default config;
