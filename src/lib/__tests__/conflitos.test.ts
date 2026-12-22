import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { blocos, compromissos, rotinas, usuarios } from "@/db/schema";
import { verAgenda } from "@/lib/agenda";
import { acharConflitos, desfazerSaida, resolverConflito, type Saida } from "@/lib/conflitos";
import { ajustarHoje, editarRotina } from "@/lib/rotinas";

// 24/12/2026 é uma quinta-feira (4), como nas telas do Penpot.
const QUINTA = "2026-12-24";
const SEXTA = "2026-12-25";
const local = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);
const as = (hora: string) => local(QUINTA, hora);
const CEDO = as("06:00");

let ana: string;

beforeEach(async () => {
  await db.delete(usuarios);
  const [conta] = await db
    .insert(usuarios)
    .values({ email: "ana@exemplo.com", senhaHash: "x" })
    .returning({ id: usuarios.id });
  ana = conta.id;
});
afterAll(() => db.$client.end());

async function rotina(titulo: string, inicio: string, termino: string, unica = false) {
  const [criada] = await db
    .insert(rotinas)
    .values({
      usuarioId: ana,
      titulo,
      diasSemana: [4],
      diasUnicaCoisa: unica ? [4] : [],
      inicio,
      termino,
      valeDesde: local("2026-12-01", "00:00"),
    })
    .returning({ id: rotinas.id });
  return criada.id;
}
async function compromisso(titulo: string, inicio: Date, termino: Date) {
  await db.insert(compromissos).values({ usuarioId: ana, titulo, inicio, termino });
}
/** O dia das telas: a proposta das 9h às 11h, com o dentista às 9h. */
async function quintaDasTelas() {
  await rotina("Ler", "08:00", "09:00");
  const proposta = await rotina("Proposta", "09:00", "11:00", true);
  await rotina("E-mails", "16:00", "17:00");
  await compromisso("Dentista", as("09:00"), as("10:00"));
  return proposta;
}

const achar = (agora = CEDO) => acharConflitos(db, ana, { de: QUINTA, agora });
const sugestao = async (agora = CEDO) => (await achar(agora))[0].sugestao;
const bloco = async (titulo: string) =>
  (
    await db
      .select()
      .from(blocos)
      .where(and(eq(blocos.titulo, titulo), eq(blocos.dia, QUINTA)))
  )[0];
async function resolver(saida: Saida, agora = CEDO) {
  await achar(agora);
  return resolverConflito(db, ana, (await bloco("Proposta")).id, saida, { agora });
}
const desfazer = async (acao: Saida["acao"], agora = CEDO) =>
  desfazerSaida(db, ana, (await bloco("Proposta")).id, acao, { agora });

describe("achar", () => {
  it("mostra a rotina, o compromisso e o horário livre sugerido", async () => {
    await quintaDasTelas();
    expect(await achar()).toEqual([
      {
        dia: QUINTA,
        blocoId: (await bloco("Proposta")).id,
        compromissoBlocoIds: [(await bloco("Dentista")).id],
        titulos: ["Dentista"],
        encontro: as("09:00"),
        sugestao: { inicio: as("10:00"), termino: as("12:00") },
      },
    ]);
  });

  it("blocos que só encostam, ou duas rotinas juntas, não são conflito", async () => {
    await rotina("Proposta", "09:00", "11:00");
    await rotina("Ler", "10:00", "11:00");
    await compromisso("Dentista", as("08:00"), as("09:00"));
    expect(await achar()).toEqual([]);
  });

  it("acha o compromisso da véspera que passa da meia-noite", async () => {
    await rotina("Proposta", "00:30", "01:30");
    await compromisso("Festa", local("2026-12-23", "22:00"), as("01:00"));
    expect(await achar(local("2026-12-23", "12:00"))).toMatchObject([
      { sugestao: { inicio: as("01:00"), termino: as("02:00") } },
    ]);
  });

  it("deixa de avisar quando o compromisso termina", async () => {
    await quintaDasTelas();
    expect(await achar(as("09:30"))).toHaveLength(1);
    expect(await achar(as("10:00"))).toEqual([]);
  });
});

describe("sugerir", () => {
  it("pula os horários em que não cabe", async () => {
    await quintaDasTelas();
    await compromisso("Contador", as("11:30"), as("12:30"));
    expect(await sugestao()).toEqual({ inicio: as("12:30"), termino: as("14:30") });
  });

  it("sem lugar depois, sugere antes", async () => {
    await rotina("Caminhada", "07:00", "08:00");
    await rotina("Proposta", "21:00", "23:00");
    await compromisso("Jantar", as("21:00"), as("23:30"));
    expect(await sugestao()).toEqual({ inicio: as("19:00"), termino: as("21:00") });
  });

  it("não sugere o que já passou, a madrugada nem o dia seguinte", async () => {
    await rotina("Caminhada", "07:00", "08:00");
    await rotina("Proposta", "21:00", "23:00");
    await compromisso("Jantar", as("21:00"), as("23:30"));
    expect(await sugestao(as("19:30"))).toBeNull();
    await db.delete(rotinas).where(eq(rotinas.titulo, "Caminhada"));
    expect(await sugestao()).toBeNull();
  });
});

describe("mover", () => {
  const mover = { acao: "mover", inicio: "10:00" } as const;

  it("muda só este dia, mantém a duração e pode ser desfeito", async () => {
    await quintaDasTelas();
    expect(await resolver(mover)).toMatchObject({
      situacao: "resolvido",
      bloco: { inicio: as("10:00"), termino: as("12:00"), movidoDe: as("09:00"), dia: QUINTA },
    });
    // A geração, que roda a cada consulta, não desfaz a mudança.
    expect(await achar()).toEqual([]);
    expect(await bloco("Proposta")).toMatchObject({ inicio: as("10:00"), unicaCoisa: true });

    expect(await desfazer("mover")).toMatchObject({
      situacao: "desfeito",
      bloco: { inicio: as("09:00"), termino: as("11:00"), movidoDe: null },
    });
    expect(await achar()).toHaveLength(1);
  });

  it("movido de novo, volta direto ao horário da rotina", async () => {
    await quintaDasTelas();
    await resolver(mover);
    await compromisso("Contador", as("11:00"), as("12:00"));
    await resolver({ acao: "mover", inicio: "12:00" });
    expect(await desfazer("mover")).toMatchObject({ bloco: { inicio: as("09:00") } });
  });

  it("mantém o ajuste feito só hoje ao desfazer", async () => {
    const id = await quintaDasTelas();
    await ajustarHoje(db, ana, id, { inicio: "09:30" }, { agora: CEDO });
    await resolver(mover);
    expect(await desfazer("mover")).toMatchObject({
      bloco: { inicio: as("09:30"), termino: as("11:00"), ajustado: true },
    });
  });

  it("a nova descrição da rotina chega ao bloco movido, e o novo horário, só ao desfazer", async () => {
    const id = await quintaDasTelas();
    await resolver(mover);
    await editarRotina(
      db,
      ana,
      id,
      { descricao: "Capítulo 2", inicio: "13:00", termino: "14:00" },
      { agora: CEDO },
    );
    expect(await bloco("Proposta")).toMatchObject({
      descricao: "Capítulo 2",
      inicio: as("10:00"),
    });
    expect(await desfazer("mover")).toMatchObject({ bloco: { inicio: as("13:00") } });
  });

  it("recusa um horário ocupado ou que já passou", async () => {
    await quintaDasTelas();
    const recusado = { situacao: "horario_indisponivel" };
    expect(await resolver({ acao: "mover", inicio: "15:00" })).toEqual(recusado);
    expect(await resolver({ acao: "mover", inicio: "06:00" }, as("09:30"))).toEqual(recusado);
    await resolver(mover);
    // Às 11h10, o horário de antes já teria terminado.
    expect(await desfazer("mover", as("11:10"))).toEqual(recusado);
  });
});

it("dispensar libera o horário, sai dos totais e pode ser desfeito", async () => {
  await quintaDasTelas();
  await resolver({ acao: "dispensar" });
  const ver = async () => {
    const resultado = await verAgenda(db, ana, { dia: QUINTA, agora: CEDO });
    if (resultado.situacao !== "ok") throw new Error(resultado.situacao);
    return resultado.agenda;
  };
  const depois = await ver();
  expect(depois).toMatchObject({ conflitos: [], totais: { unicaCoisa: 0, compromisso: 60 } });
  expect(depois.dias[0]).toMatchObject({ unicaCoisaId: null });
  expect(depois.dias[0].blocos).toContainEqual(
    expect.objectContaining({ titulo: "Proposta", dispensado: true }),
  );

  await desfazer("dispensar");
  expect(await ver()).toMatchObject({
    conflitos: [{ dia: QUINTA }],
    totais: { unicaCoisa: 120 },
  });
});

it("manter os dois cala o aviso, até outro compromisso cair em cima", async () => {
  await quintaDasTelas();
  await resolver({ acao: "manter" });
  expect(await achar()).toEqual([]);

  await compromisso("Contador", as("10:00"), as("10:30"));
  const contador = async () => (await bloco("Contador")).id;
  expect(await achar()).toMatchObject([{ compromissoBlocoIds: [await contador()] }]);

  await desfazer("manter");
  expect((await achar())[0].compromissoBlocoIds).toHaveLength(2);
});

it("recusa resolver sem conflito, desfazer sem saída e mudar o que já terminou", async () => {
  await quintaDasTelas();
  expect(await resolver({ acao: "manter" }, as("10:30"))).toEqual({ situacao: "sem_conflito" });
  expect(await desfazer("dispensar")).toEqual({ situacao: "nada_para_desfazer" });
  await resolver({ acao: "dispensar" });
  expect(await desfazer("dispensar", local(SEXTA, "08:00"))).toEqual({
    situacao: "bloco_terminado",
  });
});
