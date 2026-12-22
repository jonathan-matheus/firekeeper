// Um compromisso de quem está usando:
//   GET     mostra
//   PATCH   edita ou remarca, com os campos que mudam
//   DELETE  exclui

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, idDaRota, lerJson } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { lerCamposCompromisso } from "@/lib/campos-compromisso";
import { editarCompromisso, excluirCompromisso, verCompromisso } from "@/lib/compromissos";
import { respostaDaRecusa } from "@/lib/respostas-compromisso";

type Contexto = RouteContext<"/api/compromissos/[id]">;

export const GET = comUsuario(async (_pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  const compromisso = id && (await verCompromisso(db, usuario.id, id));
  return compromisso ? NextResponse.json({ compromisso }) : respostaDaRecusa("nao_encontrado");
});

export const PATCH = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return respostaDaRecusa("nao_encontrado");

  const corpo = await lerJson(pedido);
  if (!corpo) return pedidoInvalido("Envie as mudanças em JSON.");
  const lido = lerCamposCompromisso(corpo);
  if ("problema" in lido) return pedidoInvalido(lido.problema);
  if (!Object.keys(lido.campos).length) {
    return pedidoInvalido("Envie pelo menos um campo para mudar.");
  }

  const resultado = await editarCompromisso(db, usuario.id, id, lido.campos);
  if (resultado.situacao !== "editado") return respostaDaRecusa(resultado.situacao);
  return NextResponse.json({ compromisso: resultado.compromisso });
});

export const DELETE = comUsuario(async (_pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id || !(await excluirCompromisso(db, usuario.id, id))) {
    return respostaDaRecusa("nao_encontrado");
  }
  return new NextResponse(null, { status: 204 });
});
