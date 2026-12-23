// O objetivo maior de quem está usando:
//   PATCH   edita o texto, o prazo e os passos
//   DELETE  exclui, com os passos

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, idDaRota, lerJson } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { lerCamposObjetivo } from "@/lib/campos-objetivo";
import { editarObjetivo, excluirObjetivo } from "@/lib/objetivos";
import { respostaDaRecusa } from "@/lib/respostas-objetivo";

type Contexto = RouteContext<"/api/objetivos/[id]">;

export const PATCH = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return respostaDaRecusa({ situacao: "nao_encontrado" });

  const corpo = await lerJson(pedido);
  if (!corpo) return pedidoInvalido("Envie as mudanças em JSON.");
  const lido = lerCamposObjetivo(corpo);
  if ("problema" in lido) return pedidoInvalido(lido.problema);
  if (!Object.keys(lido.campos).length) {
    return pedidoInvalido("Envie pelo menos um campo para mudar.");
  }

  const resultado = await editarObjetivo(db, usuario.id, id, lido.campos);
  if (resultado.situacao !== "editado") return respostaDaRecusa(resultado);
  return NextResponse.json({ objetivo: resultado.objetivo });
});

export const DELETE = comUsuario(async (_pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id || !(await excluirObjetivo(db, usuario.id, id))) {
    return respostaDaRecusa({ situacao: "nao_encontrado" });
  }
  return new NextResponse(null, { status: 204 });
});
