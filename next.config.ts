import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera em .next/standalone um servidor enxuto (server.js), usado pela imagem de
  // produção (Dockerfile). Não muda nada no "next dev".
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
