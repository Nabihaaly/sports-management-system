import type { NextConfig } from "next";

// Where the NestJS backend lives. The browser only ever talks to THIS app
// (/api/...), and Next forwards the call to the backend — so the login cookie
// stays first-party in production too.
//
//   Development: leave API_PROXY_TARGET unset (defaults to localhost:3001).
//   Production:  set API_PROXY_TARGET=https://your-backend-host
const API_TARGET = process.env.API_PROXY_TARGET || "http://localhost:3001";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Better Auth already lives under /api/auth on the backend.
      { source: "/api/auth/:path*", destination: `${API_TARGET}/api/auth/:path*` },
      // Everything else: /api/xyz → backend /xyz
      { source: "/api/:path*", destination: `${API_TARGET}/:path*` },
    ];
  },
};

export default nextConfig;
