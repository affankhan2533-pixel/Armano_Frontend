import fs from 'fs';
import path from 'path';

const hasBlenderModel = fs.existsSync(
  path.join(process.cwd(), 'public', 'models', 'armano-pouch.glb')
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  env: {
    NEXT_PUBLIC_HAS_BLENDER_MODEL: hasBlenderModel ? 'true' : 'false',
  },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
  async rewrites() {
    if (!process.env.SERVER_API_URL) {
      return [];
    }
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.SERVER_API_URL}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
