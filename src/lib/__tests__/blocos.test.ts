import { asc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { blocos, compromissos, rotinas, usuarios } from "@/db/schema";
import { gerarBlocos } from "@/lib/blocos";

// 22/12/2026 é uma terça-feira (2). Maceió fica em UTC-3.
const TERCA = "2026-12-22";
const QUARTA = "2026-12-23";
const TODOS = [0, 1, 2, 3, 4, 5, 6];
const local = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);
const CEDO = local(TERCA, "06:00");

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

async function criarRotina(dados: Partial<typeof rotinas.$inferInsert> = {}) {
  const [rotina] = await db
    .insert(rotinas)
    .values({
      usuarioId: ana,
      titulo: "Estudar",
      diasSemana: TODOS,
      inicio: "08:00",
      termino: "09:30",
      valeDesde: local("2026-12-01", "00:00"),
      ...dados,
    })
    .returning();
  return rotina;
}

async function criarCompromisso(dados: Partial<typeof compromissos.$inferInsert> = {}) {
  const [compromisso] = await db
    .insert(compromissos)
    .values({
      usuarioId: ana,
      titulo: "Dentista",
      inicio: local(TERCA, "14:00"),
      termino: local(TERCA, "15:00"),
      ...dados,
    })
    .returning();
  return compromisso;
}

const guardados = () => db.select().from(blocos).orderBy(asc(blocos.inicio));

describe("blocos de rotina", () => {
  it("cria no horário de Maceió, só nos dias da semana marcados", async () => {
    const rotina = await criarRotina({
      descricao: "Capítulo 3",
      diasSemana: [2, 4],
      diasUnicaCoisa: [4],
    });
    // De domingo a sábado.
    await gerarBlocos(db, ana, { de: "2026-12-20", ate: "2026-12-26", agora: CEDO });

    expect(await guardados()).toMatchObject([
      {
        usuarioId: ana,
        tipo: "rotina",
        rotinaId: rotina.id,
        dia: TERCA,
        inicio: new Date("2026-12-22T11:00:00Z"),
        termino: new Date("2026-12-22T12:30:00Z"),
        titulo: "Estudar",
        descricao: "Capítulo 3",
        unicaCoisa: false,
      },
      { dia: "2026-12-24", unicaCoisa: true },
    ]);
  });

  it("termina no dia seguinte quando passa da meia-noite", async () => {
    await criarRotina({ inicio: "22:30", termino: "06:00" });
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    expect(await guardados()).toMatchObject([
      { dia: TERCA, inicio: local(TERCA, "22:30"), termino: local(QUARTA, "06:00") },
    ]);
  });

  it("não inventa blocos que terminaram antes de a rotina valer", async () => {
    await criarRotina({ valeDesde: local(TERCA, "10:00") });
    await gerarBlocos(db, ana, { de: "2026-12-21", ate: QUARTA, agora: local(TERCA, "10:00") });
    expect((await guardados()).map((b) => b.dia)).toEqual([QUARTA]);
  });

  it("cria os dias passados em que o app não foi aberto", async () => {
    await criarRotina();
    await gerarBlocos(db, ana, { de: "2026-12-20", ate: "2026-12-21", agora: CEDO });
    expect(await guardados()).toHaveLength(2);
  });
});

describe("blocos de compromisso", () => {
  it("copia os dados e usa o dia de Maceió, não o de UTC", async () => {
    // 22h de terça em Maceió já é quarta em UTC.
    await criarCompromisso({
      inicio: local(TERCA, "22:00"),
      termino: local(TERCA, "23:00"),
      local: "https://meet.google.com/abc",
      pessoas: ["Caio", "Duda"],
    });
    await gerarBlocos(db, ana, { de: QUARTA, agora: CEDO });
    expect(await guardados()).toEqual([]);

    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    expect(await guardados()).toMatchObject([
      {
        tipo: "compromisso",
        dia: TERCA,
        local: "https://meet.google.com/abc",
        pessoas: ["Caio", "Duda"],
        unicaCoisa: false,
      },
    ]);
  });

  it("remarcado antes da hora, muda de lugar; depois da hora, deixa o antigo no histórico", async () => {
    const { id } = await criarCompromisso();
    const remarcar = (inicio: string, termino: string) =>
      db
        .update(compromissos)
        .set({ inicio: local(TERCA, inicio), termino: local(TERCA, termino) })
        .where(eq(compromissos.id, id));
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });

    await remarcar("10:00", "11:00");
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    expect(await guardados()).toMatchObject([{ inicio: local(TERCA, "10:00") }]);

    await remarcar("17:00", "18:00");
    await gerarBlocos(db, ana, { de: TERCA, agora: local(TERCA, "12:00") });
    expect(await guardados()).toMatchObject([
      { inicio: local(TERCA, "10:00") },
      { inicio: local(TERCA, "17:00") },
    ]);
  });
});

describe("gerar de novo", () => {
  it("não repete, nem com duas gerações ao mesmo tempo", async () => {
    await criarRotina();
    await criarCompromisso();
    const gerar = () => gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: CEDO });
    await Promise.all([gerar(), gerar(), gerar()]);
    const antes = await guardados();
    expect(antes).toHaveLength(3);

    await gerar();
    expect(await guardados()).toEqual(antes);
  });

  it("a mudança na rotina chega ao que vem, e nunca ao que já terminou", async () => {
    const { id } = await criarRotina();
    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: CEDO });
    const [terca, quarta] = await guardados();

    const agora = local(TERCA, "12:00");
    await db
      .update(rotinas)
      .set({ titulo: "Ler", inicio: "19:00", termino: "20:00", valeDesde: agora })
      .where(eq(rotinas.id, id));
    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora });

    const depois = await guardados();
    expect(depois).toHaveLength(2);
    expect(depois[0]).toEqual(terca);
    expect(depois[1]).toMatchObject({
      id: quarta.id,
      titulo: "Ler",
      inicio: local(QUARTA, "19:00"),
      termino: local(QUARTA, "20:00"),
    });
  });

  it("tira o que vem quando a rotina deixa de cair naquele dia", async () => {
    const { id } = await criarRotina();
    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: CEDO });
    await db.update(rotinas).set({ diasSemana: [5] }).where(eq(rotinas.id, id));
    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: local(TERCA, "12:00") });
    expect((await guardados()).map((b) => b.dia)).toEqual([TERCA]);
  });

  it("origem excluída: fica o que já terminou, e sai o que vem", async () => {
    const { id } = await criarRotina();
    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: CEDO });
    await db.delete(rotinas).where(eq(rotinas.id, id));
    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: local(TERCA, "12:00") });
    expect(await guardados()).toMatchObject([{ dia: TERCA, rotinaId: null, titulo: "Estudar" }]);
  });

  it("não desfaz o ajuste feito só naquele dia", async () => {
    await criarRotina();
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    await db.update(blocos).set({ titulo: "Só hoje", ajustado: true });
    await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
    expect(await guardados()).toMatchObject([{ titulo: "Só hoje" }]);
  });
});

it("gerar para um usuário não cria nem altera os blocos de outro", async () => {
  await criarRotina();
  await criarCompromisso();
  const daBia = await criarRotina({ usuarioId: bia, titulo: "Correr" });
  await gerarBlocos(db, bia, { de: TERCA, agora: CEDO });
  expect(await guardados()).toMatchObject([{ usuarioId: bia, titulo: "Correr" }]);

  await db.delete(rotinas).where(eq(rotinas.id, daBia.id));
  await gerarBlocos(db, ana, { de: TERCA, agora: CEDO });
  expect((await guardados()).map((b) => b.usuarioId).sort()).toEqual([ana, ana, bia].sort());
});

describe("o banco recusa", () => {
  it.each([
    ["rotina sem dias", { diasSemana: [] }],
    ["dia que não existe", { diasSemana: [7] }],
    ["A Única Coisa num dia fora da rotina", { diasSemana: [1], diasUnicaCoisa: [2] }],
    ["rotina sem duração", { inicio: "08:00", termino: "08:00" }],
  ])("%s", async (_, dados) => {
    await expect(criarRotina(dados)).rejects.toThrow();
  });
});
