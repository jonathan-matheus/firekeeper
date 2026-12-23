import { NextRequest } from "next/server";
import { afterAll, beforeEach, expect, it } from "vitest";

import { DELETE, PATCH } from "@/app/api/objetivos/[id]/route";
import { GET, POST } from "@/app/api/objetivos/route";
import { PUT } from "@/app/api/passos/[id]/progresso/route";
import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { criarSessao } from "@/lib/sessoes";

const NOVO = {
  titulo: "Viver da minha empresa",
  prazo: "2089-12",
  passos: [{ titulo: "Enviar 3 propostas" }, { titulo: "Assinar o contrato" }],
};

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
  new NextRequest("http://localhost:3200/api/objetivos", {
    method,
    headers: {
      "content-type": "application/json",
      ...(token && { cookie: `${COOKIE_SESSAO}=${token}` }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
const com = (id: string) => ({ params: Promise.resolve({ id }) });
const definir = (corpo: unknown, token = ana) => POST(pedido("POST", token, corpo));
const editar = (id: string, corpo: unknown, token = ana) =>
  PATCH(pedido("PATCH", token, corpo), com(id));
const fazer = (id: string, corpo: unknown, token = ana) => PUT(pedido("PUT", token, corpo), com(id));
const excluir = (id: string, token = ana) => DELETE(pedido("DELETE", token), com(id));
const ver = async (token: string) => (await GET(pedido("GET", token))).json();
const definido = async () => (await (await definir(NOVO)).json()).objetivo;

async function esperarErro(resposta: Response, status: number, codigo: string) {
  expect(resposta.status).toBe(status);
  expect((await resposta.json()).erro).toMatchObject({ codigo, mensagem: expect.any(String) });
}

it("cadastra, mostra, edita, registra o andamento e exclui", async () => {
  expect(await ver(ana)).toEqual({ objetivo: null });
  const resposta = await definir(NOVO);
  expect(resposta.status).toBe(201);
  const { objetivo } = await resposta.json();
  expect(objetivo).toEqual({
    id: expect.any(String),
    titulo: "Viver da minha empresa",
    prazo: "2089-12",
    passos: [
      { id: expect.any(String), titulo: "Enviar 3 propostas", quantidade: 3, feitos: 0, situacao: "atual" },
      { id: expect.any(String), titulo: "Assinar o contrato", quantidade: 1, feitos: 0, situacao: "fechado" },
    ],
  });
  expect(await ver(ana)).toEqual({ objetivo });

  const editado = await editar(objetivo.id, { titulo: " Viver bem " });
  expect((await editado.json()).objetivo.titulo).toBe("Viver bem");

  const andou = await fazer(objetivo.passos[0].id, { feitos: 3 });
  expect(andou.status).toBe(200);
  expect(await andou.json()).toMatchObject({
    objetivo: { passos: [{ situacao: "concluido" }, { situacao: "atual" }] },
    abriu: { titulo: "Assinar o contrato" },
  });

  expect((await excluir(objetivo.id)).status).toBe(204);
  expect(await ver(ana)).toEqual({ objetivo: null });
});

it("um usuário não vê nem altera os objetivos de outro", async () => {
  const objetivo = await definido();
  expect(await ver(bia)).toEqual({ objetivo: null });
  await esperarErro(await editar(objetivo.id, { titulo: "x" }, bia), 404, "nao_encontrado");
  await esperarErro(await fazer(objetivo.passos[0].id, { feitos: 1 }, bia), 404, "nao_encontrado");
  await esperarErro(await excluir(objetivo.id, bia), 404, "nao_encontrado");
  // Cadastrar o dela não aceita os passos da outra pessoa.
  await esperarErro(await definir({ ...NOVO, passos: objetivo.passos }, bia), 400, "pedido_invalido");
  expect((await definir(NOVO, bia)).status).toBe(201);
  expect(await ver(ana)).toEqual({ objetivo });
});

it("sem sessão, responde 401", async () => {
  await esperarErro(await GET(pedido("GET")), 401, "sem_sessao");
  await esperarErro(await POST(pedido("POST", undefined, NOVO)), 401, "sem_sessao");
  await esperarErro(await PATCH(pedido("PATCH", undefined, {}), com("x")), 401, "sem_sessao");
  await esperarErro(await DELETE(pedido("DELETE"), com("x")), 401, "sem_sessao");
  await esperarErro(await PUT(pedido("PUT", undefined, {}), com("x")), 401, "sem_sessao");
});

it.each([
  { titulo: " " },
  { prazo: "2089-13" },
  { prazo: "2001-01" },
  { prazo: undefined },
  { passos: [] },
  { passos: [{ titulo: "" }] },
  { passos: ["Enviar"] },
  { passos: [{ titulo: "Enviar", quantidade: 0 }] },
  { passos: Array(51).fill({ titulo: "Enviar" }) },
])("recusa %o", async (resto) => {
  await esperarErro(await definir({ ...NOVO, ...resto }), 400, "pedido_invalido");
  expect((await ver(ana)).objetivo).toBeNull();
});

it("explica o que não dá para mudar", async () => {
  const { id, passos } = await definido();
  await esperarErro(await editar("nada", { titulo: "x" }), 404, "nao_encontrado");
  await esperarErro(await editar(id, {}), 400, "pedido_invalido");
  await esperarErro(await fazer(passos[1].id, { feitos: 1 }), 409, "passo_fechado");
  for (const feitos of [4, -1, 1.5, "1", undefined]) {
    await esperarErro(await fazer(passos[0].id, { feitos }), 400, "pedido_invalido");
  }
  await fazer(passos[0].id, { feitos: 3 });
  await esperarErro(await editar(id, { passos: [passos[1]] }), 409, "passo_concluido");
  await esperarErro(await definir(NOVO), 409, "ja_existe");
});
