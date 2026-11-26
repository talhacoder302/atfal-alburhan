import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // In production the backend lives on another domain. Proxying /api/v1
  // through this app keeps the auth cookie first-party (browsers drop
  // cross-site SameSite=Lax cookies). Set BACKEND_URL to enable it, and
  // NEXT_PUBLIC_API_URL=/api/v1 so the client calls the proxy.
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, "");
    if (!backendUrl) return [];
    return [{ source: "/api/v1/:path*", destination: `${backendUrl}/api/v1/:path*` }];
  },
};

export default nextConfig;
