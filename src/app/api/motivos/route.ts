// Os motivos que a pessoa escreveu várias vezes em "outro", para a tela
// oferecer como opção.

import { NextResponse } from "next/server";

import { db } from "@/db";
import { comUsuario } from "@/lib/api";
import { listarMotivosFrequentes } from "@/lib/resultados";

export const GET = comUsuario(async (_pedido, usuario) =>
  NextResponse.json({ frequentes: await listarMotivosFrequentes(db, usuario.id) }),
);
