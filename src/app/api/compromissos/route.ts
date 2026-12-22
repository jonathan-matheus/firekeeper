// Os compromissos de quem está usando:
//   POST  cria

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, lerJson } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { lerCamposCompromisso } from "@/lib/campos-compromisso";
import { criarCompromisso } from "@/lib/compromissos";
import { respostaDaRecusa } from "@/lib/respostas-compromisso";

export const POST = comUsuario(async (pedido, usuario) => {
  const corpo = await lerJson(pedido);
  if (!corpo) return pedidoInvalido("Envie o compromisso em JSON.");
  const lido = lerCamposCompromisso(corpo);
  if ("problema" in lido) return pedidoInvalido(lido.problema);

  const { titulo, dia, inicio, termino } = lido.campos;
  if (!titulo || !dia || !inicio || !termino) {
    return pedidoInvalido("Informe o título, o dia, o início e o término.");
  }

  const resultado = await criarCompromisso(db, usuario.id, {
    ...lido.campos,
    titulo,
    dia,
    inicio,
    termino,
  });
  if (resultado.situacao !== "criado") return respostaDaRecusa(resultado.situacao);
  return NextResponse.json({ compromisso: resultado.compromisso }, { status: 201 });
});
