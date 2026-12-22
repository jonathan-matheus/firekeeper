import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { DELETE, GET, PATCH } from "@/app/api/compromissos/[id]/route";
import { POST } from "@/app/api/compromissos/route";
import { db } from "@/db";
import { compromissos, usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { criarSessao } from "@/lib/sessoes";

const URL_API = "http://localhost:3200/api/compromissos";
// Longe o bastante para nunca ter terminado quando os testes rodam.
const NOVO = { titulo: "Conversa", dia: "2098-12-23", inicio: "15:00", termino: "16:00" };

let ana: string;
let bia: string;

async function entrar(email: string) {
  const [{ id }] = await db
    .insert(usuarios)
    .values({ email, senhaHash: "x" })
    .returning({ id: usuarios.id });
  return (await criarSessao(db, id)).token;
}
beforeEach(async () => {
  await db.delete(usuarios);
  ana = await entrar("ana@exemplo.com");
  bia = await entrar("bia@exemplo.com");
});
afterAll(() => db.$client.end());

const pedido = (method: string, token?: string, corpo?: unknown) =>
  new NextRequest(URL_API, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token && { cookie: `${COOKIE_SESSAO}=${token}` }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
const com = (id: string) => ({ params: Promise.resolve({ id }) });
const criar = (corpo: unknown, token = ana) => POST(pedido("POST", token, corpo));
const ver = (id: string, token = ana) => GET(pedido("GET", token), com(id));
const editar = (id: string, corpo: unknown, token = ana) =>
  PATCH(pedido("PATCH", token, corpo), com(id));
const criado = async (dados = {}, token = ana) =>
  (await (await criar({ ...NOVO, ...dados }, token)).json()).compromisso;

async function esperarErro(resposta: Response, status: number, codigo: string) {
  expect(resposta.status).toBe(status);
  expect((await resposta.json()).erro).toEqual({ codigo, mensagem: expect.any(String) });
}

it("cria, mostra, edita e exclui", async () => {
  const resposta = await criar({
    ...NOVO,
    titulo: " Conversa ",
    local: "https://meet.google.com/abc",
    pessoas: ["Caio ", "Duda"],
  });
  expect(resposta.status).toBe(201);
  const { compromisso } = await resposta.json();
  expect(compromisso).toEqual({
    ...NOVO,
    id: expect.any(String),
    descricao: "",
    local: "https://meet.google.com/abc",
    pessoas: ["Caio", "Duda"],
    lembrete: true,
  });
  expect(await (await ver(compromisso.id)).json()).toEqual({ compromisso });

  const editado = await editar(compromisso.id, { dia: "2098-12-24", pessoas: [] });
  expect(editado.status).toBe(200);
  expect(await editado.json()).toEqual({
    compromisso: { ...compromisso, dia: "2098-12-24", pessoas: [] },
  });

  expect((await DELETE(pedido("DELETE", ana), com(compromisso.id))).status).toBe(204);
  await esperarErro(await ver(compromisso.id), 404, "nao_encontrado");
});

it("o que já terminou não muda, mas pode ser remarcado", async () => {
  const { id } = await criado({ dia: "2020-01-02" });
  await esperarErro(await editar(id, { titulo: "Outro" }), 409, "compromisso_terminado");
  expect((await editar(id, { dia: NOVO.dia })).status).toBe(200);
});

describe("recusa", () => {
  it.each([
    ["corpo que não é um objeto", []],
    ["sem o dia", { ...NOVO, dia: undefined }],
    ["dia que não existe", { ...NOVO, dia: "2027-02-30" }],
    ["mês que não existe", { ...NOVO, dia: "2027-13-01" }],
    ["dia em outro formato", { ...NOVO, dia: "23/12/2026" }],
    ["sem duração", { ...NOVO, termino: NOVO.inicio }],
    ["local longo demais", { ...NOVO, local: "a".repeat(501) }],
    ["pessoas que não são uma lista", { ...NOVO, pessoas: "Caio" }],
    ["pessoa sem nome", { ...NOVO, pessoas: ["Caio", " "] }],
  ])("ao criar: %s", async (_nome, corpo) => {
    await esperarErro(await criar(corpo), 400, "pedido_invalido");
    expect(await db.select().from(compromissos)).toEqual([]);
  });

  it.each([
    ["sem nenhuma mudança", {}],
    ["início igual ao término guardado", { inicio: "16:00" }],
  ])("ao editar: %s", async (_nome, corpo) => {
    const { id } = await criado();
    await esperarErro(await editar(id, corpo), 400, "pedido_invalido");
  });
});

describe("cada um só acessa os seus", () => {
  it("o compromisso de outro usuário não aparece, não muda e não é excluído", async () => {
    const daBia = await criado({}, bia);
    for (const id of [daBia.id, "1"]) {
      const respostas = [
        await ver(id),
        await editar(id, { titulo: "Invadido" }),
        await DELETE(pedido("DELETE", ana), com(id)),
      ];
      for (const resposta of respostas) await esperarErro(resposta, 404, "nao_encontrado");
    }
    expect(await (await ver(daBia.id, bia)).json()).toEqual({ compromisso: daBia });
  });

  it("sem sessão, nenhuma rota responde", async () => {
    const { id } = await criado();
    const respostas = [
      await POST(pedido("POST", undefined, NOVO)),
      await GET(pedido("GET"), com(id)),
      await PATCH(pedido("PATCH", undefined, { titulo: "x" }), com(id)),
      await DELETE(pedido("DELETE"), com(id)),
    ];
    for (const resposta of respostas) await esperarErro(resposta, 401, "sem_sessao");
  });
});
