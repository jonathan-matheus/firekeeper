// As ações combinadas há 7 dias ou mais que ainda esperam o "Funcionou?".

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario } from "@/lib/api";
import { listarAcoes } from "@/lib/resultados";

export const GET = comUsuario(async (_pedido, usuario) =>
  NextResponse.json({ acoes: await listarAcoes(db, usuario.id) }),
);
