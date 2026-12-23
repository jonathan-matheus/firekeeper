import { asc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { blocos, rotinas, usuarios } from "@/db/schema";
import { gerarBlocos } from "@/lib/blocos";
import {
  ajustarHoje,
  criarRotina,
  editarRotina,
  excluirRotina,
  listarRotinas,
  verRotina,
  type NovaRotina,
} from "@/lib/rotinas";

// 22/12/2026 é uma terça-feira (2). Maceió fica em UTC-3.
const SEGUNDA = "2026-12-21";
const TERCA = "2026-12-22";
const QUARTA = "2026-12-23";
const TODOS = [0, 1, 2, 3, 4, 5, 6];
const local = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);
const MEIO_DIA = local(TERCA, "12:00");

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

/** Cria no domingo cedo, para a rotina já valer nos dias dos testes. */
async function criar(dados: Partial<NovaRotina> = {}, usuarioId = ana, trocarUnicaCoisa = false) {
  const resultado = await criarRotina(
    db,
    usuarioId,
    { titulo: "Estudar", diasSemana: TODOS, inicio: "08:00", termino: "09:00", ...dados },
    { agora: local("2026-12-20", "00:00"), trocarUnicaCoisa },
  );
  if (resultado.situacao !== "criada") throw new Error(resultado.situacao);
  return resultado.rotina;
}

const guardados = (usuarioId = ana) =>
  db
    .select()
    .from(blocos)
    .where(eq(blocos.usuarioId, usuarioId))
    .orderBy(asc(blocos.inicio));
const resumo = async () => (await guardados()).map((b) => `${b.dia} ${b.titulo}`);

describe("de hoje em diante", () => {
  it("guarda com os dados antigos os dias passados que não foram abertos", async () => {
    const { id } = await criar();
    await editarRotina(db, ana, id, { titulo: "Ler" }, { agora: MEIO_DIA });
    await gerarBlocos(db, ana, { de: "2026-12-20", ate: QUARTA, agora: MEIO_DIA });
    expect(await resumo()).toEqual([
      "2026-12-20 Estudar",
      `${SEGUNDA} Estudar`,
      `${TERCA} Estudar`,
      `${QUARTA} Ler`,
    ]);
  });

  it("atualiza na hora os dias futuros já gerados", async () => {
    const { id } = await criar();
    await gerarBlocos(db, ana, { de: TERCA, ate: "2026-12-24", agora: MEIO_DIA });
    await editarRotina(db, ana, id, { titulo: "Ler" }, { agora: MEIO_DIA });

    // Só volta ao app depois que os dias passaram.
    await gerarBlocos(db, ana, { de: TERCA, ate: "2026-12-24", agora: local("2026-12-30", "12:00") });
    expect((await resumo()).slice(-3)).toEqual([
      `${TERCA} Estudar`,
      `${QUARTA} Ler`,
      "2026-12-24 Ler",
    ]);
  });

  it("tirar um dia da rotina tira também A Única Coisa daquele dia", async () => {
    const { id } = await criar({ diasSemana: [1, 2, 3], diasUnicaCoisa: [1, 2] });
    const resultado = await editarRotina(db, ana, id, { diasSemana: [2, 3] });
    expect(resultado).toMatchObject({ rotina: { diasSemana: [2, 3], diasUnicaCoisa: [2] } });
  });

  it("confere o horário junto com o que já estava guardado", async () => {
    const { id } = await criar();
    const resultado = await editarRotina(db, ana, id, { inicio: "09:00" });
    expect(resultado).toEqual({ situacao: "sem_duracao" });
  });
});

describe("só hoje", () => {
  it("muda o bloco de hoje, e a rotina e os outros dias continuam iguais", async () => {
    const { id } = await criar({ inicio: "19:00", termino: "20:00" });
    const resultado = await ajustarHoje(
      db,
      ana,
      id,
      { titulo: "Revisar", inicio: "22:00", termino: "00:30" },
      { agora: MEIO_DIA },
    );
    expect(resultado).toMatchObject({
      situacao: "ajustado",
      bloco: {
        dia: TERCA,
        titulo: "Revisar",
        inicio: local(TERCA, "22:00"),
        termino: local(QUARTA, "00:30"),
      },
    });

    await gerarBlocos(db, ana, { de: TERCA, ate: QUARTA, agora: MEIO_DIA });
    expect((await resumo()).slice(-2)).toEqual([`${TERCA} Revisar`, `${QUARTA} Estudar`]);
    expect(await verRotina(db, ana, id)).toMatchObject({ titulo: "Estudar", inicio: "19:00" });
  });

  it("mudando só o término, mantém o início", async () => {
    const { id } = await criar({ inicio: "19:00", termino: "20:00" });
    const resultado = await ajustarHoje(db, ana, id, { termino: "21:00" }, { agora: MEIO_DIA });
    expect(resultado).toMatchObject({
      bloco: { titulo: "Estudar", inicio: local(TERCA, "19:00"), termino: local(TERCA, "21:00") },
    });
  });

  it("recusa se o bloco já terminou, se não há bloco hoje ou se fica sem duração", async () => {
    const cedo = await criar();
    const outroDia = await criar({ diasSemana: [5] });
    const noite = await criar({ inicio: "19:00", termino: "20:00" });
    const ajustar = (id: string, inicio: string) =>
      ajustarHoje(db, ana, id, { inicio }, { agora: MEIO_DIA });
    expect(await ajustar(cedo.id, "07:00")).toEqual({ situacao: "bloco_terminado" });
    expect(await ajustar(outroDia.id, "07:00")).toEqual({ situacao: "sem_bloco_hoje" });
    expect(await ajustar(noite.id, "20:00")).toEqual({ situacao: "sem_duracao" });
  });
});

describe("A Única Coisa", () => {
  const nova = {
    titulo: "Inglês",
    diasSemana: [2, 4],
    diasUnicaCoisa: [2, 4],
    inicio: "13:00",
    termino: "14:00",
  };
  const unicas = async () =>
    (await guardados()).filter((b) => b.unicaCoisa).map((b) => `${b.dia} ${b.titulo}`);

  it("recusa a segunda, diz qual já é e em que dias, e não salva nada", async () => {
    const proposta = await criar({ titulo: "Proposta", diasUnicaCoisa: [1, 2, 3, 4] });
    const conflito = {
      situacao: "unica_ocupada",
      conflitos: [{ id: proposta.id, titulo: "Proposta", dias: [2, 4] }],
      podeJuntar: true,
    };
    expect(await criarRotina(db, ana, nova)).toEqual(conflito);
    expect(await listarRotinas(db, ana)).toEqual([proposta]);

    const ingles = await criar({ ...nova, diasUnicaCoisa: [] });
    expect(await editarRotina(db, ana, ingles.id, { diasUnicaCoisa: [2, 4] })).toEqual(conflito);
    expect(await verRotina(db, ana, ingles.id)).toEqual(ingles);
  });

  it("confirmada a troca, a outra perde só os dias em que coincidem", async () => {
    const proposta = await criar({ titulo: "Proposta", diasUnicaCoisa: [1, 2, 3, 4] });
    await criar(nova, ana, true);
    expect(await verRotina(db, ana, proposta.id)).toEqual({ ...proposta, diasUnicaCoisa: [1, 3] });
  });

  it("dois pedidos ao mesmo tempo não criam duas no mesmo dia", async () => {
    const resultados = await Promise.all([criarRotina(db, ana, nova), criarRotina(db, ana, nova)]);
    expect(resultados.map((r) => r.situacao).sort()).toEqual(["criada", "unica_ocupada"]);
  });

  it("se a de hoje já terminou, a troca só vale a partir do próximo dia", async () => {
    await criar({ titulo: "Proposta", diasUnicaCoisa: TODOS });
    const ingles = await criar({ ...nova, diasSemana: TODOS, diasUnicaCoisa: [] });
    await editarRotina(
      db,
      ana,
      ingles.id,
      { diasUnicaCoisa: TODOS },
      { agora: MEIO_DIA, trocarUnicaCoisa: true },
    );
    await gerarBlocos(db, ana, { de: SEGUNDA, ate: QUARTA, agora: MEIO_DIA });
    expect((await unicas()).slice(-3)).toEqual([
      `${SEGUNDA} Proposta`,
      `${TERCA} Proposta`,
      `${QUARTA} Inglês`,
    ]);
  });

  it("a troca alcança também o bloco ajustado só hoje", async () => {
    const noite = { inicio: "19:00", termino: "20:00" };
    const proposta = await criar({ titulo: "Proposta", diasSemana: [2], diasUnicaCoisa: [2], ...noite });
    await ajustarHoje(db, ana, proposta.id, { inicio: "18:00" }, { agora: MEIO_DIA });
    expect(await unicas()).toEqual([`${TERCA} Proposta`]);

    await criarRotina(db, ana, nova, { agora: MEIO_DIA, trocarUnicaCoisa: true });
    expect(await unicas()).toEqual([`${TERCA} Inglês`]);
    expect((await guardados()).at(-1)).toMatchObject({ inicio: local(TERCA, "18:00") });
  });
});

describe("a mesma coisa em vários horários", () => {
  const FDS = { diasSemana: [0, 6], diasUnicaCoisa: [0, 6] };
  const tarde = { titulo: "Curso à tarde", ...FDS, inicio: "14:00", termino: "18:00" };
  const cedo = { agora: local("2026-12-20", "00:00") };
  const manha = () => criar({ titulo: "Curso cedo", ...FDS, inicio: "08:00", termino: "11:00" });
  /** Cria a rotina como a mesma coisa que já ocupa os dias. */
  async function juntar(dados: NovaRotina, agora = cedo.agora) {
    const resultado = await criarRotina(db, ana, dados, { agora, juntarUnicaCoisa: true });
    if (resultado.situacao !== "criada") throw new Error(resultado.situacao);
    return resultado.rotina;
  }
  const unicasDoDia = async (dia: string) =>
    (await guardados()).filter((b) => b.dia === dia && b.unicaCoisa).map((b) => b.titulo);

  it("as duas são a única no mesmo dia, e editar não pergunta de novo", async () => {
    const primeira = await manha();
    const segunda = await juntar(tarde);
    expect(await verRotina(db, ana, primeira.id)).toEqual(primeira);
    await gerarBlocos(db, ana, { de: "2026-12-26", ...cedo });
    expect(await unicasDoDia("2026-12-26")).toEqual(["Curso cedo", "Curso à tarde"]);

    const editada = await editarRotina(db, ana, segunda.id, { ...FDS, termino: "17:00" }, cedo);
    expect(editada.situacao).toBe("editada");
  });

  it("outra coisa continua em conflito com as duas, e a troca tira as duas", async () => {
    const ids = [(await manha()).id, (await juntar(tarde)).id];
    const outra = { titulo: "Ler", ...FDS, inicio: "20:00", termino: "21:00" };
    const recusa = await criarRotina(db, ana, outra, cedo);
    expect(recusa).toMatchObject({ situacao: "unica_ocupada", podeJuntar: true });
    expect("conflitos" in recusa && recusa.conflitos.map((c) => c.id)).toEqual(ids);

    await criar(outra, ana, true);
    for (const id of ids) {
      expect(await verRotina(db, ana, id)).toMatchObject({ diasUnicaCoisa: [] });
    }
    // O "Desfazer" devolve os dias a uma de cada vez: elas continuam ligadas.
    await excluirRotina(db, ana, (await listarRotinas(db, ana)).at(-1)!.id, cedo);
    for (const id of ids) {
      const devolvida = await editarRotina(db, ana, id, { diasUnicaCoisa: [0, 6] }, cedo);
      expect(devolvida.situacao).toBe("editada");
    }
  });

  it("não junta quando os dias são de duas coisas diferentes", async () => {
    await criar({ titulo: "Ler", diasUnicaCoisa: [1] });
    await criar({ titulo: "Correr", diasUnicaCoisa: [2] });
    const nova = { ...tarde, diasSemana: [1, 2], diasUnicaCoisa: [1, 2] };
    expect(await criarRotina(db, ana, nova, { ...cedo, juntarUnicaCoisa: true })).toMatchObject({
      situacao: "unica_ocupada",
      podeJuntar: false,
    });
  });

  it("juntar na edição leva também as que já eram a mesma coisa", async () => {
    await manha();
    const segunda = await juntar(tarde);
    const ler = await criar({ titulo: "Ler", diasUnicaCoisa: [1] });
    const dias = { diasSemana: [0, 1, 6], diasUnicaCoisa: [0, 1, 6] };
    const juntou = await editarRotina(db, ana, segunda.id, dias, { ...cedo, juntarUnicaCoisa: true });
    expect(juntou.situacao).toBe("editada");
    const todas = await editarRotina(db, ana, ler.id, { diasUnicaCoisa: TODOS }, cedo);
    expect(todas.situacao).toBe("editada");
  });

  it("desligar desfaz a ligação", async () => {
    await manha();
    const { id } = await juntar(tarde);
    await editarRotina(db, ana, id, { diasUnicaCoisa: [] }, cedo);
    expect(await editarRotina(db, ana, id, { diasUnicaCoisa: [6] }, cedo)).toMatchObject({
      situacao: "unica_ocupada",
    });
  });

  it("com a da manhã terminada, a da tarde já vale hoje, e continua se a outra sair", async () => {
    const hoje = { diasSemana: [2], diasUnicaCoisa: [2] };
    const primeira = await criar({ titulo: "Curso cedo", ...hoje });
    await gerarBlocos(db, ana, { de: TERCA, agora: MEIO_DIA });
    const segunda = await juntar({ ...tarde, ...hoje }, MEIO_DIA);
    await gerarBlocos(db, ana, { de: TERCA, agora: MEIO_DIA });
    expect(await unicasDoDia(TERCA)).toEqual(["Curso cedo", "Curso à tarde"]);

    await ajustarHoje(db, ana, segunda.id, { inicio: "15:00" }, { agora: MEIO_DIA });
    await excluirRotina(db, ana, primeira.id, { agora: MEIO_DIA });
    expect(await unicasDoDia(TERCA)).toEqual(["Curso cedo", "Curso à tarde"]);
  });

  it("não junta com a rotina de outro usuário", async () => {
    const daBia = await criar({ diasUnicaCoisa: TODOS }, bia);
    await juntar(tarde);
    expect(await verRotina(db, bia, daBia.id)).toEqual(daBia);
    const grupos = await db.select({ grupo: rotinas.unicaGrupo }).from(rotinas);
    expect(new Set(grupos.map((g) => g.grupo)).size).toBe(2);
  });
});

it("excluir mantém o histórico, até o que não foi aberto, e tira o que vem", async () => {
  const { id } = await criar();
  await gerarBlocos(db, ana, { de: QUARTA, agora: MEIO_DIA });
  expect(await excluirRotina(db, ana, id, { agora: MEIO_DIA })).toBe(true);
  expect(await resumo()).toEqual([
    "2026-12-20 Estudar",
    `${SEGUNDA} Estudar`,
    `${TERCA} Estudar`,
  ]);
});

it("A Única Coisa de um usuário não atrapalha nem muda a de outro", async () => {
  const daBia = await criar({ diasUnicaCoisa: TODOS }, bia);
  await criar({ diasUnicaCoisa: TODOS }, ana, true);
  expect(await verRotina(db, bia, daBia.id)).toEqual(daBia);
  expect(await db.select().from(rotinas)).toHaveLength(2);
});
