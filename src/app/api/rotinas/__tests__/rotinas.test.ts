import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DELETE, GET as VER, PATCH } from "@/app/api/rotinas/[id]/route";
import { POST as CADASTRAR_OBJETIVO } from "@/app/api/objetivos/route";
import { GET, POST } from "@/app/api/rotinas/route";
import { db } from "@/db";
import { objetivos, usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { criarSessao } from "@/lib/sessoes";

const URL_API = "http://localhost:3200/api/rotinas";
const TODOS = [0, 1, 2, 3, 4, 5, 6];
// Passa da meia-noite e dura quase o dia todo: o bloco de hoje nunca terminou,
// seja qual for a hora em que os testes rodam.
const NOVA = { titulo: "Estudar", diasSemana: TODOS, inicio: "00:01", termino: "00:00" };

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
afterEach(() => vi.restoreAllMocks());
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
const editar = (id: string, corpo: unknown, token = ana) =>
  PATCH(pedido("PATCH", token, corpo), com(id));
const criada = async (dados = {}, token = ana) =>
  (await (await criar({ ...NOVA, ...dados }, token)).json()).rotina;
const listar = async (token: string) => (await (await GET(pedido("GET", token))).json()).rotinas;

async function esperarErro(resposta: Response, status: number, codigo: string) {
  expect(resposta.status).toBe(status);
  const { erro } = await resposta.json();
  expect(erro).toMatchObject({ codigo, mensagem: expect.any(String) });
  return erro;
}

it("cria, lista, mostra, edita e exclui", async () => {
  const resposta = await criar({ ...NOVA, titulo: "  Estudar ", diasSemana: [3, 1, 3] });
  expect(resposta.status).toBe(201);
  const { rotina } = await resposta.json();
  expect(rotina).toEqual({
    id: expect.any(String),
    titulo: "Estudar",
    descricao: "",
    diasSemana: [1, 3],
    diasUnicaCoisa: [],
    inicio: "00:01",
    termino: "00:00",
    lembrete: true,
    objetivoId: null,
  });
  expect(await listar(ana)).toEqual([rotina]);
  expect(await (await VER(pedido("GET", ana), com(rotina.id))).json()).toEqual({ rotina });

  const editada = await editar(rotina.id, { vale: "hoje_em_diante", titulo: "Ler" });
  expect(editada.status).toBe(200);
  expect(await editada.json()).toEqual({ rotina: { ...rotina, titulo: "Ler" } });

  expect((await DELETE(pedido("DELETE", ana), com(rotina.id))).status).toBe(204);
  expect(await listar(ana)).toEqual([]);
});

it("só hoje, devolve o bloco e não muda a rotina", async () => {
  const rotina = await criada();
  const resposta = await editar(rotina.id, { vale: "so_hoje", titulo: "Revisar" });
  expect(resposta.status).toBe(200);
  expect(await resposta.json()).toMatchObject({
    bloco: { rotinaId: rotina.id, titulo: "Revisar" },
  });
  expect(await listar(ana)).toEqual([rotina]);
});

it("diz qual já é A Única Coisa e só troca com a confirmação", async () => {
  const proposta = await criada({ titulo: "Proposta", diasUnicaCoisa: [1, 2, 4] });
  const ingles = { ...NOVA, titulo: "Inglês", diasUnicaCoisa: [2, 4] };
  const erro = await esperarErro(await criar(ingles), 409, "unica_coisa_ocupada");
  expect(erro.conflitos).toEqual([{ id: proposta.id, titulo: "Proposta", dias: [2, 4] }]);
  expect(erro.mensagem).toContain("Proposta (terça e quinta)");

  expect((await criar({ ...ingles, trocarUnicaCoisa: true })).status).toBe(201);
  const depois = await VER(pedido("GET", ana), com(proposta.id));
  expect((await depois.json()).rotina.diasUnicaCoisa).toEqual([1]);
});

it("junta com a que já é A Única Coisa, ao criar e ao editar", async () => {
  const proposta = await criada({ titulo: "Proposta", diasUnicaCoisa: [1, 2] });
  const outra = { ...NOVA, titulo: "Proposta à tarde", diasUnicaCoisa: [2] };
  const erro = await esperarErro(await criar(outra), 409, "unica_coisa_ocupada");
  expect(erro.podeJuntar).toBe(true);
  expect((await criar({ ...outra, juntarUnicaCoisa: true })).status).toBe(201);

  const { id } = await criada({ titulo: "Proposta à noite" });
  const mudanca = { vale: "hoje_em_diante", diasUnicaCoisa: [1], juntarUnicaCoisa: true };
  expect((await editar(id, mudanca)).status).toBe(200);
  const depois = await VER(pedido("GET", ana), com(proposta.id));
  expect((await depois.json()).rotina.diasUnicaCoisa).toEqual([1, 2]);
});

describe("recusa", () => {
  it.each([
    ["corpo que não é um objeto", []],
    ["sem título", { ...NOVA, titulo: undefined }],
    ["título em branco", { ...NOVA, titulo: "  " }],
    ["título longo demais", { ...NOVA, titulo: "a".repeat(121) }],
    ["caractere nulo", { ...NOVA, descricao: "a\0b" }],
    ["nenhum dia", { ...NOVA, diasSemana: [] }],
    ["dia que não existe", { ...NOVA, diasSemana: [7] }],
    ["hora que não existe", { ...NOVA, inicio: "24:00" }],
    ["sem duração", { ...NOVA, inicio: "08:00", termino: "08:00" }],
    ["A Única Coisa fora dos dias", { ...NOVA, diasSemana: [1], diasUnicaCoisa: [2] }],
    ["lembrete que não é sim ou não", { ...NOVA, lembrete: "sim" }],
  ])("ao criar: %s", async (_nome, corpo) => {
    await esperarErro(await criar(corpo), 400, "pedido_invalido");
    expect(await listar(ana)).toEqual([]);
  });

  it.each([
    ["sem dizer quando vale", { titulo: "Ler" }],
    ["sem nenhuma mudança", { vale: "hoje_em_diante" }],
    ["objetivo só hoje", { vale: "so_hoje", objetivoId: null }],
    ["objetivo que não é um id", { vale: "hoje_em_diante", objetivoId: "x" }],
    ["dias da semana só hoje", { vale: "so_hoje", diasSemana: [1] }],
  ])("ao editar: %s", async (_nome, corpo) => {
    const rotina = await criada();
    await esperarErro(await editar(rotina.id, corpo), 400, "pedido_invalido");
    expect(await listar(ana)).toEqual([rotina]);
  });
});

describe("cada um só acessa as suas", () => {
  it("a rotina de outro usuário não aparece, não muda e não é excluída", async () => {
    const daBia = await criada({}, bia);
    expect(await listar(ana)).toEqual([]);
    // Um id que nem é um UUID tem a mesma resposta.
    for (const id of [daBia.id, "1"]) {
      const respostas = [
        await VER(pedido("GET", ana), com(id)),
        await editar(id, { vale: "hoje_em_diante", titulo: "Invadida" }),
        await editar(id, { vale: "so_hoje", titulo: "Invadida" }),
        await DELETE(pedido("DELETE", ana), com(id)),
      ];
      for (const resposta of respostas) await esperarErro(resposta, 404, "nao_encontrada");
    }
    expect(await listar(bia)).toEqual([daBia]);
  });

  it("sem sessão, nenhuma rota responde", async () => {
    const { id } = await criada();
    const respostas = [
      await GET(pedido("GET")),
      await POST(pedido("POST", undefined, NOVA)),
      await VER(pedido("GET"), com(id)),
      await PATCH(pedido("PATCH", undefined, { vale: "so_hoje", titulo: "x" }), com(id)),
      await DELETE(pedido("DELETE"), com(id)),
    ];
    for (const resposta of respostas) await esperarErro(resposta, 401, "sem_sessao");
  });
});

describe("o objetivo ligado", () => {
  const objetivoDe = async (token: string): Promise<string> => {
    const corpo = { titulo: "Viver bem", prazo: "2099-12", passos: [{ titulo: "Começar" }] };
    const resposta = await CADASTRAR_OBJETIVO(pedido("POST", token, corpo));
    return (await resposta.json()).objetivo.id;
  };
  const mudar = (id: string, objetivoId: string | null) =>
    editar(id, { vale: "hoje_em_diante", objetivoId });

  it("liga ao criar, desliga e liga de novo ao editar", async () => {
    const objetivoId = await objetivoDe(ana);
    const { id } = await criada({ objetivoId });
    expect((await listar(ana))[0].objetivoId).toBe(objetivoId);
    expect((await mudar(id, null)).status).toBe(200);
    expect((await listar(ana))[0].objetivoId).toBeNull();
    expect((await mudar(id, objetivoId)).status).toBe(200);
    expect((await listar(ana))[0].objetivoId).toBe(objetivoId);
  });
  it("não aceita o objetivo de outra pessoa", async () => {
    const objetivoId = await objetivoDe(bia);
    await esperarErro(await criar({ ...NOVA, objetivoId }), 400, "pedido_invalido");
    const { id } = await criada();
    await esperarErro(await mudar(id, objetivoId), 400, "pedido_invalido");
    expect((await listar(ana)).map((r: { objetivoId: string | null }) => r.objetivoId)).toEqual([null]);
  });
  it("excluir o objetivo mantém a rotina", async () => {
    const { id } = await criada({ objetivoId: await objetivoDe(ana) });
    await db.delete(objetivos);
    expect(await listar(ana)).toEqual([expect.objectContaining({ id, objetivoId: null })]);
  });
});

it("com o banco fora do ar, responde 500 sem mostrar o detalhe", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(db, "transaction").mockRejectedValue(new Error("detalhe interno"));
  const erro = await esperarErro(await criar(NOVA), 500, "erro_interno");
  expect(JSON.stringify(erro)).not.toContain("detalhe interno");
});
