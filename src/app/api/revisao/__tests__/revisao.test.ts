import { NextRequest } from "next/server";
import { afterAll, beforeEach, expect, it } from "vitest";

import { GET } from "@/app/api/revisao/route";
import { db } from "@/db";
import { blocos, usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { criarSessao } from "@/lib/sessoes";

const DIA = "2026-01-07";
let ana: string;
let bia: string;

/** Cada conta tem um bloco feito na semana de 5 a 11 de janeiro; a da Bia, dois. */
async function entrar(email: string, quantos: number) {
  const [{ id }] = await db
    .insert(usuarios)
    .values({ email, senhaHash: "x" })
    .returning({ id: usuarios.id });
  const inicio = new Date(`${DIA}T12:00:00Z`);
  await db.insert(blocos).values(
    Array.from({ length: quantos }, () => ({
      usuarioId: id,
      tipo: "rotina" as const,
      dia: DIA,
      inicio,
      termino: new Date(inicio.getTime() + 3_600_000),
      titulo: "Estudar",
      resultado: "feito" as const,
      resultadoEm: inicio,
    })),
  );
  return (await criarSessao(db, id)).token;
}
beforeEach(async () => {
  await db.delete(usuarios);
  ana = await entrar("ana@exemplo.com", 1);
  bia = await entrar("bia@exemplo.com", 2);
});
afterAll(() => db.$client.end());

const pedir = (busca = "", token?: string) =>
  GET(
    new NextRequest(`http://localhost:3200/api/revisao${busca}`, {
      headers: token ? { cookie: `${COOKIE_SESSAO}=${token}` } : {},
    }),
  );

it("mostra a semana pedida, só com os dados de quem pediu", async () => {
  for (const [token, total] of [[ana, 1], [bia, 2]] as const) {
    const resposta = await pedir(`?semana=${DIA}`, token);
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({
      de: "2026-01-05",
      ate: "2026-01-11",
      cumprido: { feitos: total, total, percentual: 100 },
    });
  }
});

it("sem a semana, mostra a passada", async () => {
  const { hoje, ate } = await (await pedir("", ana)).json();
  const dias = (Date.parse(hoje) - Date.parse(ate)) / 86_400_000;
  expect(dias).toBeGreaterThanOrEqual(1);
  expect(dias).toBeLessThanOrEqual(7);
});

it("recusa um dia que não existe, uma semana futura e quem não entrou", async () => {
  for (const semana of ["", "2026-02-30", "ontem", "2099-01-01"]) {
    const resposta = await pedir(`?semana=${semana}`, ana);
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).erro.codigo).toBe("pedido_invalido");
  }
  expect((await pedir()).status).toBe(401);
});
