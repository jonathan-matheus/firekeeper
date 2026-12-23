import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { blocos, usuarios } from "@/db/schema";
import { verRevisao } from "@/lib/revisao";
import { criarRotina } from "@/lib/rotinas";

// 22/12/2026 é uma terça-feira. A semana passada vai de 14 a 20.
const AGORA = new Date("2026-12-22T12:00:00-03:00");

let ana: string;
let bia: string;

beforeEach(async () => {
  await db.delete(usuarios);
  const contas = await db
    .insert(usuarios)
    .values([
      { email: "ana@exemplo.com", senhaHash: "x" },
      { email: "bia@exemplo.com", senhaHash: "x" },
    ])
    .returning({ id: usuarios.id });
  [ana, bia] = contas.map((conta) => conta.id);
});
afterAll(() => db.$client.end());

type Novo = typeof blocos.$inferInsert;
type Dados = Partial<Novo> & { hora?: number; duracao?: number };

/** Um bloco já com resultado, que a geração não tira. */
async function bloco(dia: string, dados: Dados = {}, usuarioId = ana) {
  const { hora = 9, duracao = 1, ...resto } = dados;
  const inicio = new Date(`${dia}T${String(hora).padStart(2, "0")}:00:00-03:00`);
  const resultado = resto.resultado === undefined ? "feito" : resto.resultado;
  const falhou = resultado === "parcial" || resultado === "nao_feito" || resultado === "faltei";
  const [criado] = await db
    .insert(blocos)
    .values({
      usuarioId,
      tipo: "rotina",
      dia,
      inicio,
      termino: new Date(inicio.getTime() + duracao * 3_600_000),
      titulo: "Estudar",
      ...(falhou && {
        motivo: "cansaco" as const,
        motivoTexto: "Dormi mal",
        acao: "Dormir cedo",
        perguntarEm: "2026-12-22",
      }),
      ...resto,
      resultado,
      resultadoEm: resultado && inicio,
    })
    .returning({ id: blocos.id });
  return criado.id;
}

async function ver(dia?: string, usuarioId = ana) {
  const resultado = await verRevisao(db, usuarioId, { dia, agora: AGORA });
  if (resultado.situacao !== "ok") throw new Error(resultado.situacao);
  return resultado.revisao;
}

it("os números batem com uma semana conferida à mão", async () => {
  const compromisso = { tipo: "compromisso" } as const;
  await bloco("2026-12-14", { unicaCoisa: true });
  await bloco("2026-12-14", { ...compromisso, resultado: "realizado" });
  await bloco("2026-12-15", { unicaCoisa: true, resultado: "parcial" });
  await bloco("2026-12-15");
  await bloco("2026-12-16", { resultado: "nao_feito" });
  await bloco("2026-12-20", { ...compromisso, resultado: "faltei" });
  // Fora da conta.
  await bloco("2026-12-17", { ...compromisso, resultado: "remarcado" });
  await bloco("2026-12-17", { ...compromisso, resultado: "cancelado" });
  // A semana anterior: 1 de 4.
  await bloco("2026-12-07");
  for (const dia of ["2026-12-08", "2026-12-09", "2026-12-13"]) {
    await bloco(dia, { resultado: "nao_feito" });
  }

  const r = await ver();
  expect(r).toMatchObject({
    hoje: "2026-12-22",
    de: "2026-12-14",
    ate: "2026-12-20",
    cumprido: { feitos: 3, total: 6, percentual: 50, parciais: 1, naoFeitos: 2, semResultado: 0 },
    anterior: { percentual: 25, diferenca: 25 },
    dispensados: 0,
    unicaCoisa: { feitos: 1, total: 2 },
    rotinas: { feitos: 2, total: 4 },
    compromissos: { feitos: 1, total: 2 },
  });
  expect(r.dias.map((d) => d.percentual)).toEqual([100, 50, 0, null, null, null, 0]);
  expect(r.dias[6].dia).toBe("2026-12-20");
});

it("A Única Coisa conta por dia, e só com todos os blocos dela feitos", async () => {
  const unica = { unicaCoisa: true };
  await bloco("2026-12-14", unica);
  await bloco("2026-12-14", { ...unica, hora: 14 });
  await bloco("2026-12-15", unica);
  await bloco("2026-12-15", { ...unica, hora: 14, resultado: "nao_feito" });
  await bloco("2026-12-16", unica);
  await bloco("2026-12-16", { ...unica, hora: 14, resultado: null, dispensado: true });
  expect(await ver()).toMatchObject({
    unicaCoisa: { feitos: 2, total: 3 },
    rotinas: { feitos: 4, total: 5 },
  });
});

describe("o que entra na conta", () => {
  /** Vale desde o começo da semana passada. */
  const criar = (dados = {}, agora = new Date("2026-12-14T00:00:00-03:00")) =>
    criarRotina(
      db,
      ana,
      { titulo: "Ler", diasSemana: [1, 2, 3], inicio: "20:00", termino: "21:00", ...dados },
      { agora },
    );

  it("o que terminou sem resultado conta, até nos dias que ninguém abriu", async () => {
    await criar();
    expect((await ver()).cumprido).toMatchObject({ feitos: 0, total: 3, percentual: 0, semResultado: 3 });
  });
  it("na semana atual, o que ainda não terminou não conta", async () => {
    await criar();
    await bloco("2026-12-22", { hora: 18 });
    // A rotina de segunda e o bloco de hoje, feito antes da hora.
    expect((await ver("2026-12-23")).cumprido).toMatchObject({ feitos: 1, total: 2, semResultado: 1 });
  });
  it("os dispensados ficam de fora, contados à parte", async () => {
    await criar({ diasSemana: [1] });
    await ver();
    await db.update(blocos).set({ dispensado: true });
    expect(await ver()).toMatchObject({ dispensados: 1, cumprido: { total: 0, percentual: null } });
  });
});

it("sem nada para comparar, não inventa zero", async () => {
  await bloco("2026-12-14");
  expect((await ver()).anterior).toEqual({ percentual: null, diferenca: null });
  expect(await ver("2026-12-07")).toMatchObject({ cumprido: { percentual: null }, motivos: [], acoes: [] });
});

it("aceita qualquer dia da semana, mas não uma semana que não começou", async () => {
  for (const dia of ["2026-12-14", "2026-12-20"]) expect((await ver(dia)).de).toBe("2026-12-14");
  expect((await ver("2026-12-27")).de).toBe("2026-12-21");
  const futura = await verRevisao(db, ana, { dia: "2026-12-28", agora: AGORA });
  expect(futura.situacao).toBe("futura");
});

describe("os motivos", () => {
  const falha = (dia: string, hora: number, motivo: Novo["motivo"], duracao = 1) =>
    bloco(dia, { hora, duracao, motivo, resultado: "nao_feito" });

  it("vêm do mais comum para o menos comum, com o horário em que se repetem", async () => {
    await falha("2026-12-14", 7, "cansaco");
    await falha("2026-12-15", 9, "interrupcao");
    await falha("2026-12-16", 10, "interrupcao");
    expect((await ver()).motivos).toEqual([
      { motivo: "interrupcao", texto: null, vezes: 2, horario: { inicio: "09:00", termino: "11:00" } },
      { motivo: "cansaco", texto: null, vezes: 1, horario: null },
    ]);
  });
  it("cada motivo escrito em outro conta separado, juntando as grafias", async () => {
    const outro = (dia: string, motivoTexto: string) =>
      bloco(dia, { resultado: "nao_feito", motivo: "outro", motivoTexto });
    await outro("2026-12-14", "acordei tarde.");
    await outro("2026-12-15", "Trânsito");
    await outro("2026-12-16", "Acordei tarde");
    expect((await ver()).motivos).toMatchObject([
      { motivo: "outro", texto: "Acordei tarde", vezes: 2 },
      { motivo: "outro", texto: "Trânsito", vezes: 1 },
    ]);
  });
  it("sem horário, se estão espalhados no dia ou passam da meia-noite", async () => {
    await falha("2026-12-14", 7, "cansaco");
    await falha("2026-12-15", 15, "cansaco");
    await falha("2026-12-14", 23, "esqueci", 2);
    await falha("2026-12-15", 23, "esqueci", 2);
    expect((await ver()).motivos.map((m) => m.horario)).toEqual([null, null]);
  });
});

it("as ações da semana dizem se já podem ser avaliadas e o que foi respondido", async () => {
  const falha = { resultado: "nao_feito" } as const;
  const id = await bloco("2026-12-14", { ...falha, avaliacao: "manter" });
  await bloco("2026-12-16", { ...falha, perguntarEm: "2026-12-23" });
  const { acoes } = await ver();
  expect(acoes[0]).toEqual({
    blocoId: id,
    titulo: "Estudar",
    dia: "2026-12-14",
    resultado: "nao_feito",
    acao: "Dormir cedo",
    perguntarEm: "2026-12-22",
    podeAvaliar: true,
    avaliacao: "manter",
  });
  expect(acoes[1]).toMatchObject({ podeAvaliar: false, avaliacao: null });
});

it("um usuário não vê os números de outro", async () => {
  await bloco("2026-12-14", { resultado: "nao_feito" }, bia);
  expect(await ver()).toMatchObject({ cumprido: { total: 0 }, motivos: [], acoes: [] });
  expect((await ver(undefined, bia)).cumprido.total).toBe(1);
});
