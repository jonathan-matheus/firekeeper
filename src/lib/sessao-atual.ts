// Quem está usando o app, para as páginas. Nas rotas da API, use comUsuario().
//
// Regra: toda página com dados chama exigirUsuario() e filtra pelo id que ela
// devolve. O proxy.ts só olha se o cookie existe, e um layout não é refeito a
// cada navegação, então nenhum dos dois basta.

import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { db } from "@/db";

import { COOKIE_SESSAO } from "./cookie-sessao";
import { usuarioDaSessao, type Usuario } from "./sessoes";

// cache(): uma consulta só por pedido, mesmo com vários componentes chamando.
export const usuarioAtual = cache(async (): Promise<Usuario | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  return token ? usuarioDaSessao(db, token) : null;
});

export async function exigirUsuario(): Promise<Usuario> {
  return (await usuarioAtual()) ?? redirect("/login");
}
