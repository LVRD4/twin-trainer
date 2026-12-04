import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // three ships modern ESM; let Next compile it for older browsers
  transpilePackages: ["three"],
};

export default nextConfig;
