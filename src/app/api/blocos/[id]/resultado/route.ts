// O resultado de um bloco:
//   PUT { resultado: "feito" }
//   PUT { resultado: "nao_feito", motivo, motivoTexto, acao }
// O motivoTexto só é obrigatório com o motivo "outro".
// Repetir troca o resultado.

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, idDaRota, lerJson } from "@/lib/api";
import { erroDaApi, pedidoInvalido } from "@/lib/api-erro";
import { lerResultado } from "@/lib/campos-resultado";
import { registrarResultado } from "@/lib/resultados";

type Contexto = RouteContext<"/api/blocos/[id]/resultado">;

const RECUSAS = {
  nao_encontrado: [404, "Este bloco não existe mais."],
  resultado_de_outro_tipo: [400, "Este resultado não serve para este tipo de bloco."],
  bloco_dispensado: [409, "Este bloco foi dispensado e não precisa de resultado."],
  bloco_futuro: [409, "Este bloco ainda não chegou. Marque o resultado no dia dele."],
} as const;
const recusar = (situacao: keyof typeof RECUSAS) =>
  erroDaApi(RECUSAS[situacao][0], situacao, RECUSAS[situacao][1]);

export const PUT = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return recusar("nao_encontrado");
  const lido = lerResultado(await lerJson(pedido));
  if ("problema" in lido) return pedidoInvalido(lido.problema);

  const resultado = await registrarResultado(db, usuario.id, id, lido.campos);
  if (resultado.situacao !== "registrado") return recusar(resultado.situacao);
  return NextResponse.json({ bloco: resultado.bloco });
});
