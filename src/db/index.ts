// Conexão com o PostgreSQL. Use só no servidor (Server Components,
// Server Actions, Route Handlers): a DATABASE_URL nunca vai para o navegador.

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema.ts";

// No desenvolvimento, o Next recarrega os módulos a cada mudança. Guardar o
// pool no globalThis evita abrir uma conexão nova a cada recarga.
const globalParaDb = globalThis as unknown as { pool?: Pool };

const pool =
  globalParaDb.pool ?? new Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== "production") globalParaDb.pool = pool;

export const db = drizzle({ client: pool, schema });

export type Banco = typeof db;
