import type { NextConfig } from "next";

// Static export: the app is fully client-side and talks to Supabase directly
// (row-level security guards the data), so it can be served from GitHub Pages.
// NEXT_PUBLIC_BASE_PATH is "/no-app" on GitHub Pages and empty locally.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
