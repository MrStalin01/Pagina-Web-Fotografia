import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const imagesOrigin = safeOrigin(process.env.NEXT_PUBLIC_IMAGES_URL);
// Las URLs firmadas usan el estilo "virtual host": https://{bucket}.{cuenta}.r2.cloudflarestorage.com
const r2UploadOrigin =
  process.env.R2_ACCOUNT_ID && process.env.R2_ORIGINALS_BUCKET
    ? `https://${process.env.R2_ORIGINALS_BUCKET}.${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
    : null;

/**
 * Política de seguridad de contenidos. Sin nonces para que las páginas públicas
 * sigan siendo estáticas y se sirvan desde el CDN (ver docs de Next.js sobre CSP).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${imagesOrigin ? ` ${imagesOrigin}` : ""}`,
  "font-src 'self'",
  // Subidas directas del navegador a R2 (URLs firmadas)
  `connect-src 'self'${r2UploadOrigin ? ` ${r2UploadOrigin}` : ""}`,
  "media-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Permite aislar la compilación de las pruebas E2E de la de desarrollo
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  reactStrictMode: true,
  // Sharp es un binario nativo: no se empaqueta
  serverExternalPackages: ["sharp"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // El panel y la API nunca se cachean ni se indexan
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
  async redirects() {
    // URLs de la web antigua
    return [{ source: "/galeria", destination: "/portafolio", permanent: true }];
  },
};

function safeOrigin(url?: string) {
  try {
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
}

export default nextConfig;
