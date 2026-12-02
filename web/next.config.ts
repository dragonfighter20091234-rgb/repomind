import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(process.cwd()),
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
