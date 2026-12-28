import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { serverActions: { bodySizeLimit: '4.5mb' } }, // uploads in the admin; hosts like Vercel take no more
};

export default nextConfig;
