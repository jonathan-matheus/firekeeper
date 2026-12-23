// O andamento de um passo do objetivo ativo:
//   PUT  registra o total já feito, com { feitos: 2 }

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, idDaRota, lerJson } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { lerFeitos } from "@/lib/campos-objetivo";
import { registrarProgresso } from "@/lib/objetivos";
import { respostaDaRecusa } from "@/lib/respostas-objetivo";

type Contexto = RouteContext<"/api/passos/[id]/progresso">;

export const PUT = comUsuario(async (pedido, usuario, contexto: Contexto) => {
  const id = await idDaRota(contexto);
  if (!id) return respostaDaRecusa({ situacao: "nao_encontrado" });

  const feitos = lerFeitos((await lerJson(pedido))?.feitos);
  if (feitos === undefined) return pedidoInvalido('Envie o total já feito, como { "feitos": 2 }.');

  const resultado = await registrarProgresso(db, usuario.id, id, feitos);
  if (resultado.situacao !== "registrado") return respostaDaRecusa(resultado);
  return NextResponse.json({ objetivo: resultado.objetivo, abriu: resultado.abriu });
});
