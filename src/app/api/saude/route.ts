import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { db } from "@/db";

// Diz se o app consegue falar com o banco.
export async function GET() {
  // Responde a cada pedido, nunca com um resultado guardado no build.
  await connection();

  try {
    await db.execute(sql`select 1`);
    return Response.json({ app: "ok", banco: "ok" });
  } catch (erro) {
    // O detalhe fica só no log do servidor.
    console.error("Falha ao consultar o banco:", erro);
    return Response.json({ app: "ok", banco: "erro" }, { status: 503 });
  }
}
