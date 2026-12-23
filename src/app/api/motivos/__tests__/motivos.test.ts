import { NextRequest } from "next/server";
import { afterAll, beforeEach, expect, it } from "vitest";

import { GET } from "@/app/api/motivos/route";
import { db } from "@/db";
import { blocos, usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { criarSessao } from "@/lib/sessoes";

type Conta = { id: string; token: string };
let ana: Conta;
let bia: Conta;

async function entrar(nome: string): Promise<Conta> {
  const [{ id }] = await db
    .insert(usuarios)
    .values({ email: `${nome}@exemplo.com`, senhaHash: "x" })
    .returning({ id: usuarios.id });
  return { id, token: (await criarSessao(db, id)).token };
}
beforeEach(async () => {
  await db.delete(usuarios);
  ana = await entrar("ana");
  bia = await entrar("bia");
});
afterAll(() => db.$client.end());

/** Um bloco não feito por dia, com cada motivo escrito, do mais antigo ao mais novo. */
const escrever = (conta: Conta, ...motivos: string[]) =>
  db.insert(blocos).values(
    motivos.map((motivoTexto, i) => {
      const dia = `2026-12-${String(i + 1).padStart(2, "0")}`;
      const inicio = new Date(`${dia}T09:00:00-03:00`);
      return {
        usuarioId: conta.id,
        tipo: "rotina" as const,
        titulo: "Estudar",
        dia,
        inicio,
        termino: new Date(`${dia}T10:00:00-03:00`),
        resultado: "nao_feito" as const,
        resultadoEm: inicio,
        motivo: "outro" as const,
        motivoTexto,
        acao: "Dormir cedo",
        perguntarEm: "2026-12-30",
      };
    }),
  );
const pedir = (token?: string) =>
  GET(
    new NextRequest("http://localhost:3200/api/motivos", {
      headers: token ? { cookie: `${COOKIE_SESSAO}=${token}` } : {},
    }),
  );
const frequentes = async ({ token }: Conta) => (await (await pedir(token)).json()).frequentes;

it("um motivo vira opção na terceira vez, com a grafia mais recente", async () => {
  await escrever(ana, "acordei  tarde", "Acordei tarde.");
  expect(await frequentes(ana)).toEqual([]);
  await db.delete(blocos);
  await escrever(ana, "acordei  tarde", "ACORDEI TARDE.", "Trânsito", "Acordei tarde");
  expect(await frequentes(ana)).toEqual(["Acordei tarde"]);
});

it("vêm do mais comum para o menos comum, sem repetir um motivo pronto", async () => {
  const vezes = (n: number, motivo: string) => Array<string>(n).fill(motivo);
  await escrever(ana, ...vezes(3, "Trânsito"), ...vezes(4, "Acordei tarde"), ...vezes(5, "cansaco"));
  expect(await frequentes(ana)).toEqual(["Acordei tarde", "Trânsito"]);
});

it("um usuário não vê os motivos de outro, e sem sessão não responde", async () => {
  await escrever(ana, "Acordei tarde", "Acordei tarde", "Acordei tarde");
  expect(await frequentes(bia)).toEqual([]);
  expect((await pedir()).status).toBe(401);
});
