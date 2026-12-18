import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Standalone output keeps the production Docker image small and self-contained.
  output: 'standalone',
  poweredByHeader: false,
};

export default nextConfig;
