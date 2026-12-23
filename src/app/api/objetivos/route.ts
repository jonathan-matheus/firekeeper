// O objetivo maior de quem está usando:
//   GET   mostra, ou null se não houver
//   POST  cadastra, se ainda não houver um

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, lerJson } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { lerCamposObjetivo } from "@/lib/campos-objetivo";
import { cadastrarObjetivo, verObjetivo } from "@/lib/objetivos";
import { respostaDaRecusa } from "@/lib/respostas-objetivo";

export const GET = comUsuario(async (_pedido, usuario) =>
  NextResponse.json({ objetivo: await verObjetivo(db, usuario.id) }),
);

export const POST = comUsuario(async (pedido, usuario) => {
  const corpo = await lerJson(pedido);
  if (!corpo) return pedidoInvalido("Envie o objetivo em JSON.");
  const lido = lerCamposObjetivo(corpo);
  if ("problema" in lido) return pedidoInvalido(lido.problema);

  const { titulo, prazo, passos } = lido.campos;
  if (!titulo || !prazo || !passos) {
    return pedidoInvalido("Informe o objetivo, o prazo e os passos.");
  }
  const resultado = await cadastrarObjetivo(db, usuario.id, { titulo, prazo, passos });
  if (resultado.situacao !== "cadastrado") return respostaDaRecusa(resultado);
  return NextResponse.json({ objetivo: resultado.objetivo }, { status: 201 });
});
