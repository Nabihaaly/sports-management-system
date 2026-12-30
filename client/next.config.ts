import type { NextConfig } from "next";

// Where the NestJS backend lives. The browser only ever talks to THIS app
// (/api/...), and Next forwards the call to the backend — so the login cookie
// stays first-party in production too.
//
// The address comes from API_PROXY_TARGET in .env.
const API_TARGET = process.env.API_PROXY_TARGET;

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Choosing player/owner is our own route, not Better Auth's, so it must
      // come before the /api/auth rule below.
      { source: "/api/auth/setRole", destination: `${API_TARGET}/auth/setRole` },
      // Better Auth already lives under /api/auth on the backend.
      { source: "/api/auth/:path*", destination: `${API_TARGET}/api/auth/:path*` },
      // Everything else: /api/xyz → backend /xyz
      { source: "/api/:path*", destination: `${API_TARGET}/:path*` },
    ];
  },
};

export default nextConfig;
