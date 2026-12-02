/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  images: { unoptimized: true },
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    return [{ source: "/uploads/:name", destination: "/api/uploads/:name" }];
  },
};

module.exports = nextConfig;