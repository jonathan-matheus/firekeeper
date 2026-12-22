import { defineConfig } from "drizzle-kit";

// Configuração do Drizzle Kit (gera e aplica as migrações do banco).
// Rode os comandos dentro do container do app, onde a DATABASE_URL existe:
//   docker compose exec app npm run db:generate
//   docker compose exec app npm run db:migrate
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  strict: true,
  verbose: true,
});
