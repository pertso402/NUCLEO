import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // argon2 é nativo (conferir senha) e postgres abre conexão TCP: ficam fora do bundle.
  serverExternalPackages: ["@node-rs/argon2", "postgres"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
