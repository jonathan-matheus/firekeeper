// A resposta de "Funcionou?", 7 dias depois de combinar a ação:
//   PUT { avaliacao: "manter" } ou { avaliacao: "rever" }

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, idDaRota, lerJson } from "@/lib/api";
import { erroDaApi, pedidoInvalido } from "@/lib/api-erro";
import { lerAvaliacao } from "@/lib/campos-resultado";
import { avaliarAcao } from "@/lib/resultados";

type Contexto = RouteContext<"/api/blocos/[id]/avaliacao">;

const RECUSAS = {
  nao_encontrado: [404, "Este bloco não existe mais."],
  sem_acao: [409, "Este bloco não tem uma ação para avaliar."],
  cedo_demais: [409, "Ainda é cedo para saber se esta ação funcionou."],
} as const;
const recusar = (situacao: keyof typeof RECUSAS) =>
  erroDaApi(RECUSAS[situacao][0], situacao, RECUSAS[situacao][1]);

export const PUT = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return recusar("nao_encontrado");
  const avaliacao = lerAvaliacao((await lerJson(pedido))?.avaliacao);
  if (!avaliacao) return pedidoInvalido('A avaliação precisa ser "manter" ou "rever".');

  const resultado = await avaliarAcao(db, usuario.id, id, avaliacao);
  if (resultado.situacao !== "avaliado") return recusar(resultado.situacao);
  return NextResponse.json({ bloco: resultado.bloco });
});
