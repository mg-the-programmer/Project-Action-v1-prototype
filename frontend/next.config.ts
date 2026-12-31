import type { NextConfig } from "next";
import { resolve } from "node:path";

// Server-side configuration; never exposed as a NEXT_PUBLIC secret.
const backendUrl = new URL(process.env.BACKEND_URL || "http://127.0.0.1:8000");
if (!["http:", "https:"].includes(backendUrl.protocol) || backendUrl.username || backendUrl.password || backendUrl.pathname !== "/" || backendUrl.search || backendUrl.hash) {
  throw new Error("BACKEND_URL must be an HTTP(S) origin without credentials or a path.");
}
const backend = backendUrl.origin;

const config: NextConfig = {
  devIndicators: false,
  output: "standalone",
  poweredByHeader: false,
  turbopack: { root: resolve(__dirname) },
  outputFileTracingRoot: resolve(__dirname),
  // Complete backups allow 300 MiB of originals plus base64 and metadata.
  experimental: { proxyClientMaxBodySize: "450mb" },
  async redirects() {
    return [{ source: "/new", destination: "/new-journal", permanent: false }];
  },
  async rewrites() {
    return [
      { source: "/api/legacy/:path*", destination: `${backend}/:path*` },
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
    ];
  },
};

export default config;
