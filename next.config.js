/* eslint-disable @typescript-eslint/no-require-imports */
const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: [],
  },
  // Ignore ESLint during build — lint runs as a separate CI step.
  // This prevents Prettier/ESLint formatting discrepancies (e.g. CRLF vs LF
  // on Windows vs Linux) from blocking the production build.
  eslint: {
    ignoreDuringBuilds: true,
  },
};

module.exports = withBundleAnalyzer(nextConfig);
