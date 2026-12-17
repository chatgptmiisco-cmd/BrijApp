import type { NextConfig } from 'next';

// Static export: the whole site is plain HTML, CSS and JS, deployable to any static host.
const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true }, // artwork is pre-sized webp; no image server is needed
  reactStrictMode: true,
};
export default config;
