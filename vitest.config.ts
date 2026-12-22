import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import { urlDoBancoDeTeste } from "./testes/banco.ts";

// Testes automáticos. Rode no container:
//   docker compose exec app npm test
//
// Eles gravam de verdade num banco separado (firekeeper_teste), criado e
// migrado por testes/preparar.ts. O banco de desenvolvimento não é tocado.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Fora do Next, o "server-only" acusa erro: aqui ele vira um arquivo vazio.
      "server-only": fileURLToPath(
        new URL("./node_modules/next/dist/compiled/server-only/empty.js", import.meta.url),
      ),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    globalSetup: "./testes/preparar.ts",
    env: { DATABASE_URL: urlDoBancoDeTeste() },
    // Um arquivo por vez: todos usam o mesmo banco de teste.
    fileParallelism: false,
  },
});
