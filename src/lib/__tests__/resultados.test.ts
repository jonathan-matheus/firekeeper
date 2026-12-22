import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { blocos, usuarios } from "@/db/schema";
import { verAgenda } from "@/lib/agenda";
import type { CamposResultado, Resultado } from "@/lib/campos-resultado";
import { criarCompromisso, editarCompromisso, excluirCompromisso } from "@/lib/compromissos";
import { desfazerSaida, resolverConflito } from "@/lib/conflitos";
import { avaliarAcao, listarAcoes, registrarResultado } from "@/lib/resultados";
import { ajustarHoje, criarRotina, editarRotina, excluirRotina } from "@/lib/rotinas";

// 21/12/2026 é uma segunda-feira (1), como nas telas do Penpot.
const SEGUNDA = "2026-12-21";
const local = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);
const as = (hora: string) => local(SEGUNDA, hora);
const CEDO = as("06:00");
const AGORA = as("10:10");

let ana: string;
let proposta: string;
let reuniao: string;

/** A proposta das 9h às 11h, A Única Coisa, e a reunião das 14h às 15h. */
beforeEach(async () => {
  await db.delete(usuarios);
  const [conta] = await db
    .insert(usuarios)
    .values({ email: "ana@exemplo.com", senhaHash: "x" })
    .returning({ id: usuarios.id });
  ana = conta.id;
  const rotina = await criarRotina(
    db,
    ana,
    { titulo: "Proposta", diasSemana: [1, 2], diasUnicaCoisa: [1, 2], inicio: "09:00", termino: "11:00" },
    { agora: CEDO },
  );
  const compromisso = await criarCompromisso(db, ana, {
    titulo: "Reunião",
    dia: SEGUNDA,
    inicio: "14:00",
    termino: "15:00",
  });
  if (rotina.situacao !== "criada" || compromisso.situacao !== "criado") throw new Error();
  proposta = rotina.rotina.id;
  reuniao = compromisso.compromisso.id;
  await ver();
});
afterAll(() => db.$client.end());

async function ver(dia = SEGUNDA, agora = AGORA) {
  const resultado = await verAgenda(db, ana, { dia, agora });
  if (resultado.situacao !== "ok") throw new Error(resultado.situacao);
  return resultado.agenda;
}
const bloco = async (titulo: string, dia = SEGUNDA) =>
  (await db.select().from(blocos).where(and(eq(blocos.titulo, titulo), eq(blocos.dia, dia))))[0];

const FALHA = { motivo: "interrupcao", motivoTexto: "O telefone tocou.", acao: "Silenciar." } as const;
async function registrar(
  titulo: string,
  resultado: Resultado,
  falha: CamposResultado["falha"] = null,
  { dia = SEGUNDA, agora = AGORA } = {},
) {
  return registrarResultado(db, ana, (await bloco(titulo, dia)).id, { resultado, falha }, { agora });
}

describe("registrar", () => {
  it("feito termina ali, sem motivo nem pergunta", async () => {
    expect(await registrar("Proposta", "feito")).toMatchObject({
      situacao: "registrado",
      bloco: { resultado: "feito", motivo: null, acao: null, perguntarEm: null },
    });
  });

  it("não feito guarda o motivo e pergunta 7 dias depois", async () => {
    expect(await registrar("Proposta", "nao_feito", FALHA)).toMatchObject({
      bloco: { ...FALHA, resultado: "nao_feito", perguntarEm: "2026-12-28", avaliacao: null },
    });
  });

  it("os 7 dias contam do dia em que a pessoa registrou, no fuso dela", async () => {
    // 22h de quarta em Maceió já é quinta em UTC.
    const agora = local("2026-12-23", "22:00");
    expect(await registrar("Proposta", "parcial", FALHA, { agora })).toMatchObject({
      bloco: { perguntarEm: "2026-12-30" },
    });
  });

  it("trocar para feito apaga o motivo e a pergunta", async () => {
    await registrar("Proposta", "nao_feito", FALHA);
    expect(await registrar("Proposta", "feito")).toMatchObject({
      bloco: { resultado: "feito", motivo: null, motivoTexto: null, acao: null, perguntarEm: null },
    });
  });

  it("corrigir só o motivo mantém a pergunta, e outra ação começa outra", async () => {
    await registrar("Proposta", "nao_feito", FALHA);
    const agora = local("2026-12-28", "08:00");
    await avaliarAcao(db, ana, (await bloco("Proposta")).id, "manter", { agora });
    expect(
      await registrar("Proposta", "parcial", { ...FALHA, motivo: "cansaco" }, { agora }),
    ).toMatchObject({ bloco: { motivo: "cansaco", perguntarEm: "2026-12-28", avaliacao: "manter" } });
    expect(
      await registrar("Proposta", "parcial", { ...FALHA, acao: "Dormir cedo." }, { agora }),
    ).toMatchObject({ bloco: { perguntarEm: "2027-01-04", avaliacao: null } });
  });

  it("recusa o resultado do outro tipo e o bloco dispensado", async () => {
    expect(await registrar("Reunião", "feito")).toEqual({ situacao: "resultado_de_outro_tipo" });
    await db.update(blocos).set({ dispensado: true }).where(eq(blocos.titulo, "Proposta"));
    expect(await registrar("Proposta", "feito")).toEqual({ situacao: "bloco_dispensado" });
  });

  it("de amanhã em diante, só dá para remarcar ou cancelar", async () => {
    await ver("2026-12-22");
    expect(await registrar("Proposta", "feito", null, { dia: "2026-12-22" })).toEqual({
      situacao: "bloco_futuro",
    });
    const agora = local("2026-12-20", "10:00");
    expect(await registrar("Reunião", "realizado", null, { agora })).toEqual({
      situacao: "bloco_futuro",
    });
    expect(await registrar("Reunião", "cancelado", null, { agora })).toMatchObject({
      situacao: "registrado",
    });
  });
});

describe("com resultado, o bloco vira histórico antes do término", () => {
  it("editar ou excluir a rotina não o muda", async () => {
    await registrar("Proposta", "feito");
    await editarRotina(db, ana, proposta, { titulo: "Outra", inicio: "16:00", termino: "17:00" }, { agora: AGORA });
    expect((await ver()).dias[0].blocos.map((b) => b.titulo)).toEqual(["Proposta", "Reunião"]);
    await excluirRotina(db, ana, proposta, { agora: AGORA });
    expect((await ver()).dias[0].blocos[0]).toMatchObject({
      titulo: "Proposta",
      resultado: "feito",
      inicio: as("09:00"),
      rotinaId: null,
    });
  });

  it("não aceita o ajuste de hoje", async () => {
    await registrar("Proposta", "feito");
    expect(await ajustarHoje(db, ana, proposta, { titulo: "Outra" }, { agora: AGORA })).toEqual({
      situacao: "bloco_terminado",
    });
  });

  it("outra rotina não toma A Única Coisa do dia", async () => {
    await registrar("Proposta", "feito");
    await criarRotina(
      db,
      ana,
      { titulo: "Nova", diasSemana: [1], diasUnicaCoisa: [1], inicio: "20:00", termino: "21:00" },
      { agora: AGORA, trocarUnicaCoisa: true },
    );
    const { blocos: doDia, unicaCoisaId } = (await ver()).dias[0];
    expect(doDia.filter((b) => b.unicaCoisa).map((b) => b.titulo)).toEqual(["Proposta"]);
    expect(unicaCoisaId).toBe((await bloco("Proposta")).id);
  });

  it("excluir o compromisso realizado mantém o bloco", async () => {
    await registrar("Reunião", "realizado");
    await excluirCompromisso(db, ana, reuniao, { agora: AGORA });
    expect(await bloco("Reunião")).toMatchObject({ resultado: "realizado", compromissoId: null });
  });
});

describe("remarcado e cancelado", () => {
  it("remarcado fica no histórico, e a nova data ganha outro bloco sem resultado", async () => {
    await registrar("Reunião", "remarcado");
    const mudou = await editarCompromisso(db, ana, reuniao, { dia: "2026-12-23" }, { agora: AGORA });
    expect(mudou.situacao).toBe("editado");
    expect((await ver()).dias[0].blocos[1]).toMatchObject({ titulo: "Reunião", resultado: "remarcado" });
    expect((await ver("2026-12-23")).dias[0].blocos).toMatchObject([
      { titulo: "Reunião", resultado: null },
    ]);
  });

  it("o mesmo horário não volta, porque já tem um resultado", async () => {
    await registrar("Reunião", "remarcado");
    expect(await editarCompromisso(db, ana, reuniao, { titulo: "X" }, { agora: AGORA })).toEqual({
      situacao: "terminado",
    });
  });

  it("não contam nas horas do dia", async () => {
    expect((await ver()).totais.compromisso).toBe(60);
    await registrar("Reunião", "cancelado");
    expect((await ver()).totais.compromisso).toBe(0);
  });
});

describe("conflitos", () => {
  const conflito = async () => {
    await criarCompromisso(db, ana, {
      titulo: "Dentista",
      dia: SEGUNDA,
      inicio: "10:30",
      termino: "11:30",
    });
    return ver();
  };

  it("acaba quando um dos dois ganha resultado", async () => {
    expect((await conflito()).conflitos).toHaveLength(1);
    await registrar("Dentista", "cancelado");
    expect((await ver()).conflitos).toEqual([]);
    await registrar("Dentista", "faltei", FALHA);
    expect((await ver()).conflitos).toEqual([]);
  });

  it("o horário do cancelado volta a ser sugerido", async () => {
    await registrar("Reunião", "cancelado");
    await criarCompromisso(db, ana, { titulo: "Curso", dia: SEGUNDA, inicio: "10:30", termino: "13:30" });
    expect((await ver()).conflitos[0].sugestao).toEqual({ inicio: as("13:30"), termino: as("15:30") });
  });

  it("depois do resultado, não dá para desfazer a mudança de horário", async () => {
    await conflito();
    const { id } = await bloco("Proposta");
    await resolverConflito(db, ana, id, { acao: "mover", inicio: "15:00" }, { agora: AGORA });
    await registrar("Proposta", "feito");
    expect(await desfazerSaida(db, ana, id, "mover", { agora: AGORA })).toEqual({
      situacao: "bloco_terminado",
    });
  });
});

describe("a pergunta de 7 dias depois", () => {
  const DIA_28 = local("2026-12-28", "00:00");

  it("aparece no dia certo e some depois da resposta", async () => {
    await registrar("Proposta", "nao_feito", FALHA);
    const { id } = await bloco("Proposta");
    expect(await listarAcoes(db, ana, { agora: local("2026-12-27", "23:59") })).toEqual([]);
    expect(await listarAcoes(db, ana, { agora: DIA_28 })).toEqual([
      {
        blocoId: id,
        titulo: "Proposta",
        dia: SEGUNDA,
        resultado: "nao_feito",
        acao: "Silenciar.",
        perguntarEm: "2026-12-28",
      },
    ]);
    // Quem não abriu o app no dia ainda responde depois.
    expect(await listarAcoes(db, ana, { agora: local("2027-01-10", "08:00") })).toHaveLength(1);

    expect(await avaliarAcao(db, ana, id, "rever", { agora: DIA_28 })).toMatchObject({
      situacao: "avaliado",
      bloco: { avaliacao: "rever" },
    });
    expect(await listarAcoes(db, ana, { agora: DIA_28 })).toEqual([]);
  });

  it("não aceita resposta antes da hora nem sem uma ação", async () => {
    await registrar("Proposta", "nao_feito", FALHA);
    await registrar("Reunião", "realizado");
    const avaliar = async (titulo: string) =>
      avaliarAcao(db, ana, (await bloco(titulo)).id, "manter", { agora: AGORA });
    expect(await avaliar("Proposta")).toEqual({ situacao: "cedo_demais" });
    expect(await avaliar("Reunião")).toEqual({ situacao: "sem_acao" });
  });
});
