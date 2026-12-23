// Aplica as migrações pendentes de drizzle/. A imagem de produção roda isto antes
// de subir o servidor. No desenvolvimento, use "npm run db:migrate": os dois
// anotam o que já foi aplicado na mesma tabela.

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

const cliente = new Client({ connectionString: process.env.DATABASE_URL });
try {
  await cliente.connect();
  await migrate(drizzle({ client: cliente }), { migrationsFolder: "./drizzle" });
  console.log("Migrações em dia.");
} catch (erro) {
  // Sem as tabelas certas, o servidor não pode subir.
  console.error("Falha nas migrações:", erro);
  process.exitCode = 1;
} finally {
  await cliente.end();
}
