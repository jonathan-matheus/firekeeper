// Uma rotina de quem está usando:
//   GET     mostra
//   PATCH   edita, com { vale: "hoje_em_diante" | "so_hoje" } e os campos que mudam
//   DELETE  exclui

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, idDaRota, lerJson } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { lerCamposRotina } from "@/lib/campos-rotina";
import { respostaDaRecusa } from "@/lib/respostas-rotina";
import { ajustarHoje, editarRotina, excluirRotina, verRotina } from "@/lib/rotinas";

type Contexto = RouteContext<"/api/rotinas/[id]">;

const naoEncontrada = () => respostaDaRecusa({ situacao: "nao_encontrada" });

export const GET = comUsuario(async (_pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  const rotina = id && (await verRotina(db, usuario.id, id));
  return rotina ? NextResponse.json({ rotina }) : naoEncontrada();
});

export const PATCH = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return naoEncontrada();

  const corpo = await lerJson(pedido);
  if (!corpo) return pedidoInvalido("Envie as mudanças em JSON.");
  const lido = lerCamposRotina(corpo);
  if ("problema" in lido) return pedidoInvalido(lido.problema);
  const { campos } = lido;
  if (!Object.keys(campos).length) return pedidoInvalido("Envie pelo menos um campo para mudar.");

  if (corpo.vale === "hoje_em_diante") {
    const resultado = await editarRotina(db, usuario.id, id, campos, {
      trocarUnicaCoisa: corpo.trocarUnicaCoisa === true,
      juntarUnicaCoisa: corpo.juntarUnicaCoisa === true,
    });
    if (resultado.situacao !== "editada") return respostaDaRecusa(resultado);
    return NextResponse.json({ rotina: resultado.rotina });
  }

  if (corpo.vale === "so_hoje") {
    const { diasSemana, diasUnicaCoisa, lembrete, objetivoId, ...doBloco } = campos;
    if (diasSemana || diasUnicaCoisa || lembrete !== undefined || objetivoId !== undefined) {
      return pedidoInvalido("Só hoje, dá para mudar o título, a descrição e os horários.");
    }
    const resultado = await ajustarHoje(db, usuario.id, id, doBloco);
    if (resultado.situacao !== "ajustado") return respostaDaRecusa(resultado);
    return NextResponse.json({ bloco: resultado.bloco });
  }

  return pedidoInvalido('Diga se a mudança vale "hoje_em_diante" ou "so_hoje".');
});

export const DELETE = comUsuario(async (_pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id || !(await excluirRotina(db, usuario.id, id))) return naoEncontrada();
  return new NextResponse(null, { status: 204 });
});
