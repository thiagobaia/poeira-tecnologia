import type { NextConfig } from "next";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com https://www.mercadopago.com https://sdk.mercadopago.com https://http2.mlstatic.com https://hcaptcha.com https://*.hcaptcha.com https://www.googletagmanager.com https://googleads.g.doubleclick.net",
  "style-src 'self' 'unsafe-inline' https://hcaptcha.com https://*.hcaptcha.com",
  "img-src 'self' data: blob: https://images.pexels.com https://images.unsplash.com https://*.tile.openstreetmap.org https://unpkg.com https://www.mercadopago.com https://www.mercadolibre.com https://http2.mlstatic.com https://img.youtube.com https://www.google.com https://www.googletagmanager.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://www.googleadservices.com https://*.google.com.br",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "connect-src 'self' https://api.github.com https://viacep.com.br https://nominatim.openstreetmap.org https://api.mercadopago.com https://http2.mlstatic.com https://*.mercadopago.com https://*.mercadolibre.com https://hcaptcha.com https://*.hcaptcha.com https://www.google.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://www.googleadservices.com https://*.google.com.br",
  "frame-src 'self' https://www.youtube.com https://*.mercadopago.com https://*.mercadolibre.com https://hcaptcha.com https://*.hcaptcha.com https://td.doubleclick.net",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-XSS-Protection", value: "1; mode=block" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=(self)",
  },
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  ...(process.env.NODE_ENV === "production"
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  logging: { serverFunctions: false },
  allowedDevOrigins: ['poeira.tech'],
  serverExternalPackages: [
    "@whiskeysockets/baileys",
    "@vladmandic/face-api",
    "@tensorflow/tfjs",
    "@tensorflow/tfjs-backend-wasm",
  ],
  images: {
    formats: ["image/webp"],
  },
  experimental: {
    // 6mb no transporte (overhead multipart); validação real da foto = 5 MB.
    serverActions: {
      bodySizeLimit: "6mb",
    },
    // Evita truncar multipart de /api quando o proxy ainda interceptar alguma rota.
    proxyClientMaxBodySize: "10mb",
  },
  async redirects() {
    return [
      { source: "/solucoes", destination: "/planos", permanent: true },
      { source: "/precos", destination: "/planos", permanent: true },
      { source: "/nichos", destination: "/planos", permanent: true },
      {
        source: "/artigos",
        has: [{ type: "query", key: "categoria", value: "BARBEARIA" }],
        destination: "/artigos/categoria/barbearia",
        permanent: true,
      },
      {
        source: "/artigos",
        has: [{ type: "query", key: "categoria", value: "PETSHOP" }],
        destination: "/artigos/categoria/pet-shop",
        permanent: true,
      },
      {
        source: "/artigos",
        has: [{ type: "query", key: "categoria", value: "ESTETICA" }],
        destination: "/artigos/categoria/estetica",
        permanent: true,
      },
      {
        source: "/artigos",
        has: [{ type: "query", key: "categoria", value: "GESTAO" }],
        destination: "/artigos/categoria/gestao",
        permanent: true,
      },
      {
        // Paginação antiga por query (?pagina=2) virou caminho.
        source: "/artigos",
        has: [{ type: "query", key: "pagina", value: "(?<pagina>\\d+)" }],
        destination: "/artigos/pagina/:pagina",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/uploads/:path*",
        destination: "/api/uploads/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/api/uploads/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, must-revalidate",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;