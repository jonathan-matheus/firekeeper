// Base das rotas da API. Elas recebem um NextRequest e devolvem uma resposta,
// sem depender de tela: os testes chamam a função da rota direto.

import type { NextRequest } from "next/server";

import { db } from "@/db";

import { erroDaApi } from "./api-erro";
import { COOKIE_SESSAO } from "./cookie-sessao";
import { usuarioDaSessao, type Usuario } from "./sessoes";

/**
 * Lê o corpo JSON, ou devolve null se ele não for um objeto JSON.
 *
 * Exigir o Content-Type também protege contra outros sites: um formulário de
 * fora não consegue enviar application/json sem a permissão do navegador.
 */
export async function lerJson(pedido: NextRequest): Promise<Record<string, unknown> | null> {
  const tipo = pedido.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (tipo !== "application/json") return null;
  try {
    const corpo: unknown = await pedido.json();
    return corpo && typeof corpo === "object" && !Array.isArray(corpo)
      ? (corpo as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Envolve uma rota que precisa de sessão. Toda rota com dados usa isto e filtra
 * pelo usuario.id recebido:
 *   export const GET = comUsuario(async (pedido, usuario) => ...)
 */
export function comUsuario(
  rota: (pedido: NextRequest, usuario: Usuario) => Response | Promise<Response>,
) {
  return async (pedido: NextRequest): Promise<Response> => {
    const token = pedido.cookies.get(COOKIE_SESSAO)?.value;
    const usuario = token ? await usuarioDaSessao(db, token) : null;
    if (!usuario) return erroDaApi(401, "sem_sessao", "Entre na sua conta.");
    return rota(pedido, usuario);
  };
}
