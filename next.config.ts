import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const nextConfig: NextConfig = {
  // 動態模式配置 - 支援 API 路由和伺服器端功能

  // face-api is browser-only (media tools). Do NOT transpile
  // @huggingface/transformers — Next Client SSR would pick transformers.node.mjs
  // and fail resolving onnxruntime WASM/WebGPU assets under Turbopack.
  transpilePackages: ["@vladmandic/face-api"],

  // Prefer browser build if anything still resolves the package during bundling.
  turbopack: {
    resolveAlias: {
      "@huggingface/transformers":
        "./node_modules/@huggingface/transformers/dist/transformers.web.js",
    },
  },

  // Keep ffmpeg/ffprobe installer binaries in the youtube convert serverless bundle.
  outputFileTracingIncludes: {
    "/api/youtube-bilibili-convert": [
      "./node_modules/@ffmpeg-installer/**/*",
      "./node_modules/@ffprobe-installer/**/*",
      "./.vendor/yt-dlp/**/*",
      "./.vendor/ffmpeg/**/*",
    ],
  },

  // 圖片優化設定
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.google.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**",
        port: "",
        pathname: "/**",
      },
    ],
  },

  // 添加正確的 MIME type 給 .mjs 檔案
  async headers() {
    return [
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/:path*.(ico|png|jpg|jpeg|webp|svg|woff2)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400",
          },
        ],
      },
      {
        source: "/pdf.worker.min.mjs",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
        ],
      },
    ];
  },

  // 其他配置
  experimental: {
    serverActions: {
      bodySizeLimit: "50mb",
    },
  },
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    // Serve the published ES modules unchanged so their worker and WASM imports stay same-origin.
    const dest = join(process.cwd(), "public", "media-codecs");
    const workerDir = dirname(require.resolve("@ffmpeg/ffmpeg/worker"));
    const coreDir = join(dirname(require.resolve("@ffmpeg/core")), "../esm");
    mkdirSync(dest, { recursive: true });
    for (const name of readdirSync(workerDir).filter((name) => name.endsWith(".js"))) {
      copyFileSync(join(workerDir, name), join(dest, name));
    }
    for (const name of ["ffmpeg-core.js", "ffmpeg-core.wasm"]) {
      copyFileSync(join(coreDir, name), join(dest, name));
    }
  }
  return nextConfig;
}
