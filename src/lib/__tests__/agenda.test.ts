import { afterAll, beforeEach, expect, it } from "vitest";

import { db } from "@/db";
import { blocos, compromissos, rotinas, usuarios } from "@/db/schema";
import { verAgenda } from "@/lib/agenda";

// 22/12/2026 é uma terça-feira (2). Maceió fica em UTC-3.
const TERCA = "2026-12-22";
const local = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);
const CEDO = local(TERCA, "06:00");

let ana: string;

beforeEach(async () => {
  await db.delete(usuarios);
  const [conta] = await db
    .insert(usuarios)
    .values({ email: "ana@exemplo.com", senhaHash: "x" })
    .returning({ id: usuarios.id });
  ana = conta.id;
  const valeDesde = local("2026-12-01", "00:00");
  await db.insert(rotinas).values([
    {
      usuarioId: ana,
      titulo: "Proposta",
      diasSemana: [1, 2, 3],
      diasUnicaCoisa: [2, 3],
      inicio: "09:00",
      termino: "11:00",
      valeDesde,
    },
    // Passa da meia-noite: 7h30, todas no dia em que começa.
    { usuarioId: ana, titulo: "Dormir", diasSemana: [0], inicio: "22:30", termino: "06:00", valeDesde },
  ]);
  await db.insert(compromissos).values({
    usuarioId: ana,
    titulo: "Dentista",
    inicio: local(TERCA, "08:00"),
    termino: local(TERCA, "08:45"),
  });
});
afterAll(() => db.$client.end());

async function ver(pedido: Parameters<typeof verAgenda>[2] = {}) {
  const resultado = await verAgenda(db, ana, { agora: CEDO, ...pedido });
  if (resultado.situacao !== "ok") throw new Error(resultado.situacao);
  return resultado.agenda;
}

it("sem pedir o dia, mostra hoje em ordem, com A Única Coisa e os totais", async () => {
  const agenda = await ver();
  expect(agenda).toMatchObject({
    hoje: TERCA,
    de: TERCA,
    ate: TERCA,
    dias: [{ dia: TERCA, blocos: [{ titulo: "Dentista" }, { titulo: "Proposta" }] }],
    totais: { unicaCoisa: 120, rotina: 0, compromisso: 45 },
  });
  expect(agenda.dias[0].unicaCoisaId).toBe(agenda.dias[0].blocos[1].id);
});

it("hoje é o dia de Maceió, não o de UTC", async () => {
  // 22h de terça em Maceió já é quarta em UTC.
  expect((await ver({ agora: local(TERCA, "22:00") })).hoje).toBe(TERCA);
});

it.each([
  ["segunda", "2026-12-21"],
  ["domingo", "2026-12-27"],
])("a semana vai de segunda a domingo, pedida pela %s", async (_nome, dia) => {
  const agenda = await ver({ dia, semana: true });
  expect(agenda).toMatchObject({ de: "2026-12-21", ate: "2026-12-27" });
  expect(agenda.dias.map((d) => [d.dia.slice(-2), d.blocos.length, d.unicaCoisaId !== null])).toEqual([
    ["21", 1, false],
    ["22", 2, true],
    ["23", 1, true],
    ["24", 0, false],
    ["25", 0, false],
    ["26", 0, false],
    ["27", 1, false],
  ]);
  expect(agenda.totais).toEqual({ unicaCoisa: 240, rotina: 120 + 450, compromisso: 45 });
});

it("traz o bloco da véspera que passa da meia-noite, sem contar no dia", async () => {
  const segunda = await ver({ dia: "2026-12-21" });
  expect(segunda.vespera).toMatchObject([{ titulo: "Dormir", dia: "2026-12-20" }]);
  expect(segunda.dias[0].blocos.map((b) => b.titulo)).toEqual(["Proposta"]);
  expect(segunda.totais.rotina).toBe(120);
  expect((await ver()).vespera).toEqual([]);
});

it("a semana atravessa a virada do ano", async () => {
  const agenda = await ver({ dia: "2027-01-01", semana: true });
  expect(agenda).toMatchObject({ de: "2026-12-28", ate: "2027-01-03" });
  expect(agenda.dias.map((d) => d.dia)).toContain("2026-12-31");
});

it("ver de novo não repete nem troca os blocos", async () => {
  expect(await ver({ semana: true })).toEqual(await ver({ semana: true }));
});

it("vai até um ano à frente, e não gera nada além disso", async () => {
  await ver({ dia: "2027-12-22" });
  const antes = await db.$count(blocos);
  expect(await verAgenda(db, ana, { dia: "2027-12-23", agora: CEDO })).toEqual({
    situacao: "distante",
  });
  expect(await db.$count(blocos)).toBe(antes);
});
