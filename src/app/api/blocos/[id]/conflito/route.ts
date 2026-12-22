// O conflito de um bloco de rotina com um compromisso:
//   POST               resolve, com { acao: "mover", inicio: "10:00" },
//                      { acao: "dispensar" } ou { acao: "manter" }
//   DELETE ?acao=mover desfaz uma dessas saídas

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, idDaRota, lerJson } from "@/lib/api";
import { erroDaApi, pedidoInvalido } from "@/lib/api-erro";
import { hora } from "@/lib/campos";
import { desfazerSaida, resolverConflito, type Acao, type Saida } from "@/lib/conflitos";

type Contexto = RouteContext<"/api/blocos/[id]/conflito">;

const ehAcao = (valor: unknown): valor is Acao =>
  valor === "mover" || valor === "dispensar" || valor === "manter";
const acaoInvalida = () => pedidoInvalido('A ação precisa ser "mover", "dispensar" ou "manter".');

const RECUSAS = {
  nao_encontrado: [404, "Este bloco não existe mais."],
  sem_conflito: [409, "Este bloco não tem mais um conflito para resolver."],
  horario_indisponivel: [409, "Este horário já passou ou não está mais livre."],
  bloco_terminado: [409, "Este bloco já terminou e não muda mais."],
  nada_para_desfazer: [409, "Não há nada para desfazer neste bloco."],
} as const;
const recusar = (situacao: keyof typeof RECUSAS) =>
  erroDaApi(RECUSAS[situacao][0], situacao, RECUSAS[situacao][1]);

export const POST = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return recusar("nao_encontrado");
  const corpo = await lerJson(pedido);
  if (!ehAcao(corpo?.acao)) return acaoInvalida();

  let saida: Saida;
  if (corpo.acao === "mover") {
    const inicio = hora(corpo.inicio);
    if (!inicio) return pedidoInvalido("Informe o novo início no formato 07:30.");
    saida = { acao: "mover", inicio };
  } else {
    saida = { acao: corpo.acao };
  }

  const resultado = await resolverConflito(db, usuario.id, id, saida);
  if (resultado.situacao !== "resolvido") return recusar(resultado.situacao);
  return NextResponse.json({ bloco: resultado.bloco });
});

export const DELETE = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return recusar("nao_encontrado");
  const acao = pedido.nextUrl.searchParams.get("acao");
  if (!ehAcao(acao)) return acaoInvalida();

  const resultado = await desfazerSaida(db, usuario.id, id, acao);
  if (resultado.situacao !== "desfeito") return recusar(resultado.situacao);
  return NextResponse.json({ bloco: resultado.bloco });
});
