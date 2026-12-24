import type { NextConfig } from "next";
import { withBotId } from "botid/next/config";

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  // Varias fotos (ya comprimidas en el navegador) en un solo guardado; Vercel corta en 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  images: {
    // Vercel Hobby incluye 5.000 transformaciones al mes; al agotarse, /_next/image responde 402.
    // Las fotos se sirven directo desde Supabase (el CMS ya las comprime a WebP al subirlas).
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "qmdxmvswtqpvushfogjn.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default withBotId(nextConfig);
