import { readFileSync } from "node:fs";
import type { NextConfig } from "next";
import { z } from "zod";

const { version } = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync("package.json", "utf8")));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The running version, shown by the health endpoint and system.about (PRD PROV-02, SET-11).
  env: { APP_VERSION: version },
  // Images are resized by Supabase Storage at fixed slot sizes, never by Next.js (ARCHITECTURE AD-8).
  images: { unoptimized: true },
  // AGENTS.md belongs to the owner; Next.js must not append its own rules to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The admin, including its sign-in forms, is never framed by another site (ARCHITECTURE §16.2).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
