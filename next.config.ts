import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL ?? "http://localhost:8080";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // On a developer machine Next passes these on. On the server Caddy does it first.
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
      { source: "/photos/:path*", destination: `${backend}/photos/:path*` },
    ];
  },
};

export default config;
