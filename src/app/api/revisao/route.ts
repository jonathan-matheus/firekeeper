// A revisão da semana de quem está usando:
//   GET                     a semana passada
//   GET ?semana=2026-12-14  a semana em que o dia cai

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { dia as lerDia } from "@/lib/campos";
import { verRevisao } from "@/lib/revisao";

export const GET = comUsuario(async (pedido, usuario) => {
  const pedida = pedido.nextUrl.searchParams.get("semana");
  const dia = lerDia(pedida);
  if (pedida !== null && !dia) {
    return pedidoInvalido("Informe um dia que exista, no formato 2026-12-31.");
  }
  const resultado = await verRevisao(db, usuario.id, { dia });
  if (resultado.situacao === "futura") {
    return pedidoInvalido("A revisão vai até a semana atual.");
  }
  return NextResponse.json(resultado.revisao);
});
