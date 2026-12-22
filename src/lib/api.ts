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
 * O id de uma rota com [id], ou null se não for um UUID. O banco acusaria erro:
 * para quem pede, ele só não existe.
 */
export async function idDaRota({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) ? id : null;
}

/**
 * Envolve uma rota que precisa de sessão. Toda rota com dados usa isto e filtra
 * pelo usuario.id recebido:
 *   export const GET = comUsuario(async (pedido, usuario) => ...)
 * Numa rota com [id], o contexto do Next chega como terceiro parâmetro.
 */
export function comUsuario<Contexto extends unknown[] = []>(
  rota: (
    pedido: NextRequest,
    usuario: Usuario,
    ...contexto: Contexto
  ) => Response | Promise<Response>,
) {
  return async (pedido: NextRequest, ...contexto: Contexto): Promise<Response> => {
    // Fora do try: no build, ler o cookie lança um erro do próprio Next, que é
    // como ele descobre que a rota não pode ficar pronta de antemão.
    const token = pedido.cookies.get(COOKIE_SESSAO)?.value;
    try {
      const usuario = token ? await usuarioDaSessao(db, token) : null;
      if (!usuario) return erroDaApi(401, "sem_sessao", "Entre na sua conta.");
      return await rota(pedido, usuario, ...contexto);
    } catch (erro) {
      // O detalhe fica só no log do servidor.
      console.error("Falha na API:", erro);
      return erroDaApi(500, "erro_interno", "Algo deu errado. Tente de novo daqui a pouco.");
    }
  };
}
