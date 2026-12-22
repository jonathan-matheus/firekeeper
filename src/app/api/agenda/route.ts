// A agenda de quem está usando:
//   GET                     hoje
//   GET ?dia=2026-12-23     um dia
//   GET ?semana=2026-12-23  a semana em que o dia cai

import { NextResponse } from "next/server";

import { db } from "@/db";
import { verAgenda } from "@/lib/agenda";
import { comUsuario } from "@/lib/api";
import { pedidoInvalido } from "@/lib/api-erro";
import { dia as lerDia } from "@/lib/campos";

export const GET = comUsuario(async (pedido, usuario) => {
  const parametros = pedido.nextUrl.searchParams;
  const semana = parametros.has("semana");
  if (semana && parametros.has("dia")) return pedidoInvalido("Escolha entre o dia e a semana.");

  const pedida = parametros.get(semana ? "semana" : "dia");
  const dia = lerDia(pedida);
  if (pedida !== null && !dia) {
    return pedidoInvalido("Informe um dia que exista, no formato 2026-12-31.");
  }

  const resultado = await verAgenda(db, usuario.id, { dia, semana });
  if (resultado.situacao === "distante") {
    return pedidoInvalido("A agenda mostra até um ano à frente.");
  }
  return NextResponse.json(resultado.agenda);
});
