import type { NextConfig } from "next";

const isCapacitorBuild = process.env.CAPACITOR_BUILD === "1";

const nextConfig: NextConfig = {
  output: isCapacitorBuild ? "export" : "standalone",
  reactStrictMode: true,
  ...(isCapacitorBuild ? { images: { unoptimized: true } } : {}),
};

export default nextConfig;
