import type { NextConfig } from "next";

// Cache Components desativado de propósito: o painel é dinâmico (sessão e dados
// por requisição) e o site lê o banco a cada acesso. O modelo clássico é mais
// simples e previsível aqui. Ver node_modules/next/dist/docs/app/guides/caching-without-cache-components.md
const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "https://pijzeapyunqicibjxxjj.supabase.co");

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
        hostname: supabaseUrl.hostname,
        port: supabaseUrl.port,
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
