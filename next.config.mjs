import { dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 작품 사진은 brushways Supabase 공개 저장소(artworks/heelang/…)에서 온다.
const SUPABASE_ORIGIN = new URL(
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "https://clmkmhxttyiazomfqwmd.supabase.co"
).origin;

/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Keep production deploys unblocked while legacy lint debt is handled separately.
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    formats: ["image/webp", "image/avif"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    domains: [
      "imagedelivery.net",
      // 필요시 다른 외부 도메인도 추가
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: new URL(SUPABASE_ORIGIN).hostname,
        pathname: "/storage/v1/object/public/artworks/heelang/**",
      },
    ],
  },
  // Vercel 배포를 위해 output: export 제거
  // ...(process.env.NODE_ENV === "production" && {
  //   output: "export",
  //   trailingSlash: true,
  //   distDir: "out",
  // }),
  experimental: {
    reactCompiler: false,
    optimizePackageImports: ["lucide-react", "@radix-ui/react-icons"],
  },
  ...(process.env.NODE_ENV === "development" && {
    onDemandEntries: {
      maxInactiveAge: 60 * 1000,
      pagesBufferLength: 2,
    },
  }),
  webpack: (config, { dev, isServer }) => {
    if (dev) {
      config.cache = {
        type: "filesystem",
        buildDependencies: {
          config: [__filename],
        },
      };

      config.watchOptions = {
        poll: false,
        ignored: ["**/node_modules/**", "**/.git/**", "**/.next/**"],
      };
    }

    // splitChunks 는 Next 기본값을 쓴다. 예전의 node_modules 전체 vendors 그룹은
    // CSS 까지 JS 청크로 묶어 모든 페이지에 <script src="….css"> 를 박았다.

    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }

    return config;
  },
  serverRuntimeConfig: {
    // 서버 사이드 설정
  },
  publicRuntimeConfig: {
    // 클라이언트 사이드 설정
  },
  compress: true,
  poweredByHeader: false,
  async redirects() {
    return [
      // 2025 개인전 페이지가 전시 아카이브 아래로 옮겨갔다 (2026-10-31).
      { source: '/exhibition', destination: '/exhibitions/gil', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              `img-src 'self' data: blob: ${SUPABASE_ORIGIN}`,
              "connect-src 'self'",
              "media-src 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/images/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [];
  },
};

export default nextConfig;
