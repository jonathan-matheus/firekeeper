// As rotinas de quem está usando:
//   GET   lista
//   POST  cria

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario, lerJson } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { lerCamposRotina } from "@/lib/campos-rotina";
import { respostaDaRecusa } from "@/lib/respostas-rotina";
import { criarRotina, listarRotinas } from "@/lib/rotinas";

export const GET = comUsuario(async (_pedido, usuario) =>
  NextResponse.json({ rotinas: await listarRotinas(db, usuario.id) }),
);

export const POST = comUsuario(async (pedido, usuario) => {
  const corpo = await lerJson(pedido);
  if (!corpo) return pedidoInvalido("Envie a rotina em JSON.");
  const lido = lerCamposRotina(corpo);
  if ("problema" in lido) return pedidoInvalido(lido.problema);

  const { titulo, diasSemana, inicio, termino } = lido.campos;
  if (!titulo || !diasSemana || !inicio || !termino) {
    return pedidoInvalido("Informe o título, os dias da semana, o início e o término.");
  }

  const resultado = await criarRotina(
    db,
    usuario.id,
    { ...lido.campos, titulo, diasSemana, inicio, termino },
    {
      trocarUnicaCoisa: corpo.trocarUnicaCoisa === true,
      juntarUnicaCoisa: corpo.juntarUnicaCoisa === true,
    },
  );
  if (resultado.situacao !== "criada") return respostaDaRecusa(resultado);
  return NextResponse.json({ rotina: resultado.rotina }, { status: 201 });
});
