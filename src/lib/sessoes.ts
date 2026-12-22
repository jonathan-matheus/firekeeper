// Sessões guardadas no banco. O cookie leva um token aleatório, e o banco só
// guarda o hash dele. Aqui não há nada do Next: o cookie fica em sessao-atual.ts.

import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt, lte, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { sessoes, usuarios } from "@/db/schema";

export const SESSAO_DIAS = 30;

export type Usuario = { id: string; email: string };

const hashDoToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function criarSessao(db: Banco, usuarioId: string) {
  const agora = new Date();
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(agora.getTime() + SESSAO_DIAS * 24 * 60 * 60 * 1000);

  // Aproveita o login para limpar as sessões vencidas.
  await db.delete(sessoes).where(lte(sessoes.expiraEm, agora));
  await db.insert(sessoes).values({ tokenHash: hashDoToken(token), usuarioId, expiraEm });
  return { token, expiraEm };
}

export async function usuarioDaSessao(db: Banco, token: string): Promise<Usuario | null> {
  const [usuario] = await db
    .select({ id: usuarios.id, email: usuarios.email })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    // now() do banco: durante a montagem da página, o Next recusa o new Date().
    .where(and(eq(sessoes.tokenHash, hashDoToken(token)), gt(sessoes.expiraEm, sql`now()`)));
  return usuario ?? null;
}

export async function encerrarSessao(db: Banco, token: string) {
  await db.delete(sessoes).where(eq(sessoes.tokenHash, hashDoToken(token)));
}
