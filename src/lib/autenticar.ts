// Confere e-mail e senha, com limite de tentativas.

import { and, count, eq, gt, lte, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { tentativasLogin, usuarios } from "@/db/schema";

import { normalizarEmail } from "./contas";
import { conferirSenha, gerarHash, SENHA_MAXIMO } from "./senha";

export const JANELA_MINUTOS = 15;
export const LIMITES = {
  // Mesmo e-mail e mesmo endereço: quem está errando a própria senha.
  emailEIp: 5,
  // Um endereço testando vários e-mails.
  ip: 20,
  // Vários endereços contra a mesma conta. É mais alto para dificultar que
  // alguém de fora bloqueie o dono da conta só errando a senha dele.
  email: 50,
};

export type Resultado =
  | { situacao: "ok"; usuarioId: string }
  // Um motivo só: a tela não pode revelar se o e-mail tem conta.
  | { situacao: "incorreto" }
  | { situacao: "bloqueado" };

// Conferido quando o e-mail não existe, para a resposta levar o mesmo tempo.
let hashDeMentira: Promise<string> | undefined;

export async function autenticar(
  db: Banco,
  entrada: { email: string; senha: string; ip: string },
): Promise<Resultado> {
  const email = normalizarEmail(entrada.email);
  const { senha, ip } = entrada;
  // Textos que nenhuma conta aceita: nem chegam ao banco.
  if (!email || email.length > 254 || !senha || senha.length > SENHA_MAXIMO) {
    return { situacao: "incorreto" };
  }

  const inicioDaJanela = new Date(Date.now() - JANELA_MINUTOS * 60 * 1000);
  await db.delete(tentativasLogin).where(lte(tentativasLogin.em, inicioDaJanela));

  // Registra antes de contar: assim, muitos pedidos ao mesmo tempo não
  // passam todos juntos pela contagem.
  const [tentativa] = await db
    .insert(tentativasLogin)
    .values({ email, ip, em: new Date() })
    .returning({ id: tentativasLogin.id });

  const mesmoEmail = sql`${tentativasLogin.email} = ${email}`;
  const mesmoIp = sql`${tentativasLogin.ip} = ${ip}`;
  const [total] = await db
    .select({
      emailEIp: count(sql`case when ${mesmoEmail} and ${mesmoIp} then 1 end`),
      ip: count(sql`case when ${mesmoIp} then 1 end`),
      email: count(sql`case when ${mesmoEmail} then 1 end`),
    })
    .from(tentativasLogin)
    .where(gt(tentativasLogin.em, inicioDaJanela));

  if (
    total.emailEIp > LIMITES.emailEIp ||
    total.ip > LIMITES.ip ||
    total.email > LIMITES.email
  ) {
    // Insistir durante o bloqueio não aumenta a espera.
    await db.delete(tentativasLogin).where(eq(tentativasLogin.id, tentativa.id));
    return { situacao: "bloqueado" };
  }

  const [usuario] = await db
    .select({ id: usuarios.id, senhaHash: usuarios.senhaHash })
    .from(usuarios)
    .where(eq(usuarios.email, email));
  hashDeMentira ??= gerarHash("conta que não existe");
  const confere = await conferirSenha(senha, usuario?.senhaHash ?? (await hashDeMentira));
  if (!usuario || !confere) return { situacao: "incorreto" };

  await db
    .delete(tentativasLogin)
    .where(and(eq(tentativasLogin.email, email), eq(tentativasLogin.ip, ip)));
  return { situacao: "ok", usuarioId: usuario.id };
}
