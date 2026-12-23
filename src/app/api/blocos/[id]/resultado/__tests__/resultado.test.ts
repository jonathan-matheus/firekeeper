import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, expect, it } from "vitest";

import { GET as LISTAR } from "@/app/api/acoes/route";
import { PUT as AVALIAR } from "@/app/api/blocos/[id]/avaliacao/route";
import { PUT as REGISTRAR } from "@/app/api/blocos/[id]/resultado/route";
import { db } from "@/db";
import { blocos, usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { FUSO } from "@/lib/fuso";
import { criarSessao } from "@/lib/sessoes";

const HA_7_DIAS = new Date(Date.now() - 7 * 86_400_000);
const FALHA = {
  resultado: "nao_feito",
  motivo: "interrupcao",
  motivoTexto: "O telefone tocou.",
  acao: "Silenciar o celular.",
};

type Conta = { token: string; bloco: string };
let ana: Conta;
let bia: Conta;

/** Cria a conta com um bloco de rotina que terminou há 7 dias. */
async function entrar(nome: string): Promise<Conta> {
  const [{ id }] = await db
    .insert(usuarios)
    .values({ email: `${nome}@exemplo.com`, senhaHash: "x" })
    .returning({ id: usuarios.id });
  const [bloco] = await db
    .insert(blocos)
    .values({
      usuarioId: id,
      tipo: "rotina",
      titulo: `Rotina de ${nome}`,
      dia: HA_7_DIAS.toLocaleDateString("en-CA", { timeZone: FUSO }),
      inicio: new Date(HA_7_DIAS.getTime() - 3_600_000),
      termino: HA_7_DIAS,
    })
    .returning({ id: blocos.id });
  return { bloco: bloco.id, token: (await criarSessao(db, id)).token };
}
beforeEach(async () => {
  await db.delete(usuarios);
  ana = await entrar("ana");
  bia = await entrar("bia");
});
afterAll(() => db.$client.end());

const pedido = (method: string, token?: string, corpo?: unknown) =>
  new NextRequest("http://localhost:3200/api/teste", {
    method,
    headers: {
      "content-type": "application/json",
      ...(token && { cookie: `${COOKIE_SESSAO}=${token}` }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
const com = (id: string) => ({ params: Promise.resolve({ id }) });
const registrar = (id: string, corpo: unknown, token?: string) =>
  REGISTRAR(pedido("PUT", token, corpo), com(id));
const avaliar = (id: string, corpo: unknown, token?: string) =>
  AVALIAR(pedido("PUT", token, corpo), com(id));
const acoes = async ({ token }: Conta) =>
  (await (await LISTAR(pedido("GET", token))).json()).acoes;
/** Faz de conta que a ação foi combinada há 7 dias. */
const passar7Dias = ({ bloco }: Conta) =>
  db
    .update(blocos)
    .set({ perguntarEm: new Date().toLocaleDateString("en-CA", { timeZone: FUSO }) })
    .where(eq(blocos.id, bloco));

async function esperarErro(resposta: Response, status: number, codigo: string) {
  expect(resposta.status).toBe(status);
  expect((await resposta.json()).erro).toEqual({ codigo, mensagem: expect.any(String) });
}

it("registra, pergunta 7 dias depois e guarda a resposta", async () => {
  const resposta = await registrar(ana.bloco, { ...FALHA, acao: "  Silenciar o celular. " }, ana.token);
  expect(resposta.status).toBe(200);
  expect((await resposta.json()).bloco).toMatchObject({ id: ana.bloco, ...FALHA });
  expect(await acoes(ana)).toEqual([]);
  await esperarErro(await avaliar(ana.bloco, { avaliacao: "manter" }, ana.token), 409, "cedo_demais");

  await passar7Dias(ana);
  expect(await acoes(ana)).toMatchObject([{ blocoId: ana.bloco, acao: FALHA.acao }]);
  const avaliada = await avaliar(ana.bloco, { avaliacao: "manter" }, ana.token);
  expect(avaliada.status).toBe(200);
  expect((await avaliada.json()).bloco.avaliacao).toBe("manter");
  expect(await acoes(ana)).toEqual([]);
});

it("feito não precisa de mais nada, e ignora um motivo enviado junto", async () => {
  const resposta = await registrar(ana.bloco, { ...FALHA, resultado: "feito" }, ana.token);
  expect((await resposta.json()).bloco).toMatchObject({ resultado: "feito", motivo: null, acao: null });
  await esperarErro(await avaliar(ana.bloco, { avaliacao: "manter" }, ana.token), 409, "sem_acao");
});

it("um motivo pronto dispensa o texto, e outro guarda o que foi escrito", async () => {
  const pronto = await registrar(ana.bloco, { ...FALHA, motivoTexto: "  " }, ana.token);
  expect((await pronto.json()).bloco).toMatchObject({ motivo: "interrupcao", motivoTexto: null });
  const outro = { ...FALHA, motivo: "outro", motivoTexto: "Acordei tarde" };
  const escrito = await registrar(ana.bloco, outro, ana.token);
  expect((await escrito.json()).bloco).toMatchObject(outro);
});

it.each([
  ["sem resultado", {}],
  ["resultado que não existe", { resultado: "talvez" }],
  ["não feito sem mais nada", { resultado: "nao_feito" }],
  ["parcial sem motivo", { ...FALHA, resultado: "parcial", motivo: undefined }],
  ["motivo que não existe", { ...FALHA, motivo: "preguica" }],
  ["frase longa demais", { ...FALHA, motivoTexto: "a".repeat(281) }],
  ["outro sem texto", { ...FALHA, motivo: "outro", motivoTexto: undefined }],
  ["outro só com pontuação", { ...FALHA, motivo: "outro", motivoTexto: " ... " }],
  ["outro longo demais", { ...FALHA, motivo: "outro", motivoTexto: "a".repeat(41) }],
  ["ação vazia", { ...FALHA, acao: "" }],
  ["ação longa demais", { ...FALHA, acao: "a".repeat(281) }],
])("recusa %s", async (_nome, corpo) => {
  await esperarErro(await registrar(ana.bloco, corpo, ana.token), 400, "pedido_invalido");
});

it("recusa resultado de compromisso numa rotina e avaliação que não existe", async () => {
  await esperarErro(
    await registrar(ana.bloco, { resultado: "realizado" }, ana.token),
    400,
    "resultado_de_outro_tipo",
  );
  await esperarErro(await avaliar(ana.bloco, { avaliacao: "sim" }, ana.token), 400, "pedido_invalido");
});

it("um usuário não vê, registra nem avalia o que é de outro", async () => {
  await registrar(ana.bloco, FALHA, ana.token);
  await passar7Dias(ana);
  expect(await acoes(bia)).toEqual([]);
  await esperarErro(await registrar(ana.bloco, { resultado: "feito" }, bia.token), 404, "nao_encontrado");
  await esperarErro(await avaliar(ana.bloco, { avaliacao: "rever" }, bia.token), 404, "nao_encontrado");
  const [bloco] = await db.select().from(blocos).where(eq(blocos.id, ana.bloco));
  expect(bloco).toMatchObject({ resultado: "nao_feito", avaliacao: null });
});

it("id inválido não existe, e sem sessão não responde", async () => {
  await esperarErro(await registrar("abc", { resultado: "feito" }, ana.token), 404, "nao_encontrado");
  await esperarErro(await avaliar("abc", { avaliacao: "manter" }, ana.token), 404, "nao_encontrado");
  await esperarErro(await registrar(ana.bloco, { resultado: "feito" }), 401, "sem_sessao");
  await esperarErro(await avaliar(ana.bloco, { avaliacao: "manter" }), 401, "sem_sessao");
  await esperarErro(await LISTAR(pedido("GET")), 401, "sem_sessao");
});
