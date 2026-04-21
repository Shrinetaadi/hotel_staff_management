import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@osm/db"],
  serverExternalPackages: ["postgres"],
  devIndicators: false,
};

export default nextConfig;
