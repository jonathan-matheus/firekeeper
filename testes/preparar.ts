import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, escapeIdentifier } from "pg";

import { urlDoBancoDeTeste } from "./banco.ts";

// Roda uma vez, antes dos testes: recria o banco de teste do zero com as
// migrações de drizzle/. Assim, as próprias migrações também são testadas.
export default async function preparar() {
  const url = new URL(urlDoBancoDeTeste());
  const nome = decodeURIComponent(url.pathname.slice(1));
  // Trava: daqui para baixo o banco é apagado.
  if (!nome.endsWith("_teste")) throw new Error(`"${nome}" não é um banco de teste.`);

  const manutencao = new URL(url);
  manutencao.pathname = "/postgres";
  const admin = new Client({ connectionString: manutencao.toString() });
  await admin.connect();
  await admin.query(`drop database if exists ${escapeIdentifier(nome)} with (force)`);
  await admin.query(`create database ${escapeIdentifier(nome)}`);
  await admin.end();

  const cliente = new Client({ connectionString: url.toString() });
  await cliente.connect();
  await migrate(drizzle({ client: cliente }), { migrationsFolder: "./drizzle" });
  await cliente.end();
}
