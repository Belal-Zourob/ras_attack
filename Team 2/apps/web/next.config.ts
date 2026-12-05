import type { NextConfig } from 'next'

// The browser only talks to the Next.js origin; /api/* is proxied to the backend.
// Rewrites are resolved at build time, so API_URL must be set during `next build`.
const apiUrl = process.env.API_URL ?? 'http://localhost:4100'

const nextConfig: NextConfig = {
  transpilePackages: ['@notes/ui'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/:path*` }]
  },
}

export default nextConfig
