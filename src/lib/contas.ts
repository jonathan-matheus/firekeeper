// Criação de contas e troca de senha. Só o comando scripts/conta.ts usa isto:
// o app não tem cadastro aberto.

import { eq } from "drizzle-orm";

import type { Banco } from "../db/index.ts";
import { sessoes, usuarios } from "../db/schema.ts";
import { gerarHash, problemaNaSenha } from "./senha.ts";

/** Erro com mensagem pronta para mostrar a quem usa o comando. */
export class ErroDeConta extends Error {}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validarEmail(email: string): string {
  const normalizado = normalizarEmail(email);
  if (normalizado.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizado)) {
    throw new ErroDeConta("E-mail inválido.");
  }
  return normalizado;
}

function exigirSenhaValida(senha: string) {
  const problema = problemaNaSenha(senha);
  if (problema) throw new ErroDeConta(problema);
}

export async function contaExiste(db: Banco, email: string): Promise<boolean> {
  const achados = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(eq(usuarios.email, normalizarEmail(email)));
  return achados.length > 0;
}

export async function criarConta(db: Banco, email: string, senha: string) {
  const emailValido = validarEmail(email);
  exigirSenhaValida(senha);

  const [conta] = await db
    .insert(usuarios)
    .values({ email: emailValido, senhaHash: await gerarHash(senha) })
    .onConflictDoNothing({ target: usuarios.email })
    .returning({ id: usuarios.id, email: usuarios.email });
  if (!conta) throw new ErroDeConta("Já existe uma conta com esse e-mail.");
  return conta;
}

/** Troca a senha e encerra todas as sessões da conta, em todos os aparelhos. */
export async function trocarSenha(db: Banco, email: string, senha: string) {
  exigirSenhaValida(senha);
  const senhaHash = await gerarHash(senha);

  await db.transaction(async (tx) => {
    const [conta] = await tx
      .update(usuarios)
      .set({ senhaHash, senhaTrocadaEm: new Date() })
      .where(eq(usuarios.email, normalizarEmail(email)))
      .returning({ id: usuarios.id });
    if (!conta) throw new ErroDeConta("Não existe conta com esse e-mail.");
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, conta.id));
  });
}
