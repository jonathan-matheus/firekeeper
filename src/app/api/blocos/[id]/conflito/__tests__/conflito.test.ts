import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { GET as VER_AGENDA } from "@/app/api/agenda/route";
import { DELETE, POST } from "@/app/api/blocos/[id]/conflito/route";
import { db } from "@/db";
import { blocos, compromissos, rotinas, usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { FUSO } from "@/lib/fuso";
import { criarSessao } from "@/lib/sessoes";

// Daqui a uma semana: nada terminou, seja qual for o dia em que os testes rodam.
const DIA = new Date(Date.now() + 7 * 86_400_000).toLocaleDateString("en-CA", { timeZone: FUSO });
const as = (hora: string) => new Date(`${DIA}T${hora}:00-03:00`);

type Conta = { id: string; token: string };
let ana: Conta;
let bia: Conta;

/** Cria a conta com uma rotina das 9h às 11h e um compromisso às 9h. */
async function entrar(nome: string): Promise<Conta> {
  const [{ id }] = await db
    .insert(usuarios)
    .values({ email: `${nome}@exemplo.com`, senhaHash: "x" })
    .returning({ id: usuarios.id });
  await db.insert(rotinas).values({
    usuarioId: id,
    titulo: "Proposta",
    diasSemana: [0, 1, 2, 3, 4, 5, 6],
    inicio: "09:00",
    termino: "11:00",
  });
  await db
    .insert(compromissos)
    .values({ usuarioId: id, titulo: "Dentista", inicio: as("09:00"), termino: as("10:00") });
  return { id, token: (await criarSessao(db, id)).token };
}
beforeEach(async () => {
  await db.delete(usuarios);
  ana = await entrar("ana");
  bia = await entrar("bia");
});
afterAll(() => db.$client.end());

const pedido = (method: string, busca: string, token?: string, corpo?: unknown) =>
  new NextRequest(`http://localhost:3200/api/${busca}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token && { cookie: `${COOKIE_SESSAO}=${token}` }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
const com = (id: string) => ({ params: Promise.resolve({ id }) });
const resolver = (id: string, corpo: unknown, token?: string) =>
  POST(pedido("POST", `blocos/${id}/conflito`, token, corpo), com(id));
const desfazer = (id: string, acao: string, token?: string) =>
  DELETE(pedido("DELETE", `blocos/${id}/conflito?acao=${acao}`, token), com(id));
const conflitos = async ({ token }: Conta) =>
  (await (await VER_AGENDA(pedido("GET", `agenda?dia=${DIA}`, token))).json()).conflitos;

async function esperarErro(resposta: Response, status: number, codigo: string) {
  expect(resposta.status).toBe(status);
  expect((await resposta.json()).erro).toEqual({ codigo, mensagem: expect.any(String) });
}

it("a agenda traz o conflito, e mover para a sugestão resolve e pode ser desfeito", async () => {
  const [conflito] = await conflitos(ana);
  expect(conflito).toMatchObject({
    dia: DIA,
    sugestao: { inicio: as("10:00").toISOString(), termino: as("12:00").toISOString() },
  });

  const resposta = await resolver(conflito.blocoId, { acao: "mover", inicio: "10:00" }, ana.token);
  expect(resposta.status).toBe(200);
  expect(await resposta.json()).toMatchObject({
    bloco: { id: conflito.blocoId, inicio: conflito.sugestao.inicio },
  });
  expect(await conflitos(ana)).toEqual([]);
  await esperarErro(
    await resolver(conflito.blocoId, { acao: "manter" }, ana.token),
    409,
    "sem_conflito",
  );

  expect((await desfazer(conflito.blocoId, "mover", ana.token)).status).toBe(200);
  expect(await conflitos(ana)).toEqual([conflito]);
  await esperarErro(
    await desfazer(conflito.blocoId, "mover", ana.token),
    409,
    "nada_para_desfazer",
  );
});

it.each([
  ["sem a ação", {}],
  ["ação que não existe", { acao: "apagar" }],
  ["mover sem o horário", { acao: "mover" }],
  ["hora que não existe", { acao: "mover", inicio: "25:00" }],
])("recusa %s", async (_nome, corpo) => {
  const [{ blocoId }] = await conflitos(ana);
  await esperarErro(await resolver(blocoId, corpo, ana.token), 400, "pedido_invalido");
  await esperarErro(await desfazer(blocoId, "apagar", ana.token), 400, "pedido_invalido");
  expect(await conflitos(ana)).toHaveLength(1);
});

it("o compromisso não é movido nem dispensado", async () => {
  const [{ compromissoBlocoIds }] = await conflitos(ana);
  const resposta = await resolver(compromissoBlocoIds[0], { acao: "dispensar" }, ana.token);
  await esperarErro(resposta, 404, "nao_encontrado");
});

describe("cada um só acessa os seus", () => {
  it("o bloco de outro usuário não muda", async () => {
    const [{ blocoId }] = await conflitos(bia);
    for (const id of [blocoId, "1"]) {
      await esperarErro(await resolver(id, { acao: "dispensar" }, ana.token), 404, "nao_encontrado");
      await esperarErro(await desfazer(id, "dispensar", ana.token), 404, "nao_encontrado");
    }
    const daBia = await db
      .select()
      .from(blocos)
      .where(and(eq(blocos.usuarioId, bia.id), eq(blocos.dispensado, true)));
    expect(daBia).toEqual([]);
  });

  it("sem sessão, nenhuma rota responde", async () => {
    const [{ blocoId }] = await conflitos(ana);
    await esperarErro(await resolver(blocoId, { acao: "dispensar" }), 401, "sem_sessao");
    await esperarErro(await desfazer(blocoId, "dispensar"), 401, "sem_sessao");
  });
});
