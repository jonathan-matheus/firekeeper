import { NextRequest } from "next/server";
import { afterAll, beforeEach, expect, it } from "vitest";

import { GET } from "@/app/api/agenda/route";
import { db } from "@/db";
import { blocos, compromissos, usuarios } from "@/db/schema";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";
import { criarSessao } from "@/lib/sessoes";

const URL_API = "http://localhost:3200/api/agenda";
const DIA = "2026-12-23";

let ana: string;
let bia: string;

/** Cria a conta com um compromisso no dia, e devolve o token. */
async function entrar(nome: string) {
  const [{ id }] = await db
    .insert(usuarios)
    .values({ email: `${nome}@exemplo.com`, senhaHash: "x" })
    .returning({ id: usuarios.id });
  await db.insert(compromissos).values({
    usuarioId: id,
    titulo: `Reunião de ${nome}`,
    inicio: new Date(`${DIA}T15:00:00-03:00`),
    termino: new Date(`${DIA}T16:00:00-03:00`),
    local: "https://meet.google.com/abc",
    pessoas: ["Caio"],
  });
  return (await criarSessao(db, id)).token;
}
beforeEach(async () => {
  await db.delete(usuarios);
  ana = await entrar("ana");
  bia = await entrar("bia");
});
afterAll(() => db.$client.end());

const ver = (busca = "", token?: string) =>
  GET(
    new NextRequest(URL_API + busca, {
      headers: token ? { cookie: `${COOKIE_SESSAO}=${token}` } : {},
    }),
  );

it("mostra o dia pedido, com os dados do bloco", async () => {
  const resposta = await ver(`?dia=${DIA}`, ana);
  expect(resposta.status).toBe(200);
  expect(await resposta.json()).toEqual({
    hoje: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
    de: DIA,
    ate: DIA,
    vespera: [],
    dias: [
      {
        dia: DIA,
        unicaCoisaId: null,
        blocos: [
          {
            id: expect.any(String),
            tipo: "compromisso",
            rotinaId: null,
            compromissoId: expect.any(String),
            dia: DIA,
            inicio: "2026-12-23T18:00:00.000Z",
            termino: "2026-12-23T19:00:00.000Z",
            titulo: "Reunião de ana",
            descricao: "",
            local: "https://meet.google.com/abc",
            pessoas: ["Caio"],
            unicaCoisa: false,
            ajustado: false,
            movidoDe: null,
            dispensado: false,
            resultado: null,
            motivo: null,
            motivoTexto: null,
            acao: null,
            perguntarEm: null,
            avaliacao: null,
          },
        ],
      },
    ],
    totais: { unicaCoisa: 0, rotina: 0, compromisso: 60 },
    conflitos: [],
  });
});

it("sem parâmetro, mostra hoje; com semana, mostra os sete dias", async () => {
  const hoje = await (await ver("", ana)).json();
  expect(hoje.dias.map((d: { dia: string }) => d.dia)).toEqual([hoje.hoje]);
  const semana = await (await ver(`?semana=${DIA}`, ana)).json();
  expect(semana.dias).toHaveLength(7);
});

it.each(["?dia=", "?dia=2026-02-30", "?semana=amanha", `?dia=${DIA}&semana=${DIA}`, "?dia=2099-01-01"])(
  "recusa %s",
  async (busca) => {
    const resposta = await ver(busca, ana);
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).erro.codigo).toBe("pedido_invalido");
  },
);

it("um usuário não vê nem gera os blocos de outro", async () => {
  const textoDaAna = await (await ver(`?semana=${DIA}`, ana)).text();
  expect(textoDaAna).toContain("Reunião de ana");
  expect(textoDaAna).not.toContain("Reunião de bia");
  expect(await db.$count(blocos)).toBe(1);
  expect(await (await ver(`?dia=${DIA}`, bia)).text()).toContain("Reunião de bia");
});

it("sem sessão, não responde", async () => {
  expect((await ver(`?dia=${DIA}`)).status).toBe(401);
});
