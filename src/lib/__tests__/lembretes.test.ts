import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/db";
import { blocos, usuarios } from "@/db/schema";
import { verAgenda } from "@/lib/agenda";
import { criarCompromisso, editarCompromisso } from "@/lib/compromissos";
import { resolverConflito } from "@/lib/conflitos";
import { prepararEnvio, resumirFalha, type Email } from "@/lib/email";
import { enviarLembretes } from "@/lib/lembretes";
import { registrarResultado } from "@/lib/resultados";
import { criarRotina } from "@/lib/rotinas";
import { escreverLembrete } from "@/lib/textos-lembrete";

// 21/12/2026 é uma segunda-feira (1), como nas telas do Penpot.
const SEGUNDA = "2026-12-21";
const as = (hora: string, dia = SEGUNDA) => new Date(`${dia}T${hora}:00-03:00`);
const CEDO = as("06:00");

let ana: string;
let recebidos: Email[];

const rodar = (hora: string, dia = SEGUNDA) =>
  enviarLembretes(db, async (email) => void recebidos.push(email), { agora: as(hora, dia) });
const assuntos = () => recebidos.map((e) => e.assunto);
const criarConta = async (email: string) => {
  const [conta] = await db
    .insert(usuarios)
    .values({ email, senhaHash: "x" })
    .returning({ id: usuarios.id });
  return conta.id;
};
const proposta = (usuarioId: string, resto = {}) =>
  criarRotina(
    db,
    usuarioId,
    { titulo: "Proposta", diasSemana: [1], inicio: "09:00", termino: "11:00", ...resto },
    { agora: CEDO },
  );
const reuniao = async (resto = {}) => {
  const criado = await criarCompromisso(db, ana, {
    titulo: "Reunião",
    dia: SEGUNDA,
    inicio: "14:00",
    termino: "15:00",
    ...resto,
  });
  if (criado.situacao !== "criado") throw new Error(criado.situacao);
  return criado.compromisso;
};

beforeEach(async () => {
  await db.delete(usuarios);
  ana = await criarConta("ana@exemplo.com");
  recebidos = [];
});

describe("enviarLembretes", () => {
  it("avisa 5 minutos antes da rotina e 10 antes do compromisso, sem abrir o app", async () => {
    await proposta(ana);
    await reuniao();
    await rodar("08:54");
    expect(assuntos()).toEqual([]);
    await rodar("08:55");
    expect(assuntos()).toEqual(["Às 9h: Proposta"]);
    await rodar("13:49");
    expect(recebidos).toHaveLength(1);
    await rodar("13:50");
    expect(assuntos()).toEqual(["Às 9h: Proposta", "Às 14h: Reunião"]);
  });

  it("não repete, nem com dois processos ao mesmo tempo", async () => {
    await proposta(ana);
    await Promise.all([rodar("08:55"), rodar("08:55")]);
    await rodar("08:56");
    expect(recebidos).toHaveLength(1);
  });

  it("manda para o e-mail de cada conta só o que é dela", async () => {
    const bia = await criarConta("bia@exemplo.com");
    await proposta(ana);
    await proposta(bia, { titulo: "Ler" });
    await rodar("08:56");
    expect(recebidos.map((e) => [e.para, e.assunto]).sort()).toEqual([
      ["ana@exemplo.com", "Às 9h: Proposta"],
      ["bia@exemplo.com", "Às 9h: Ler"],
    ]);
  });

  it("não avisa do que começou, foi desligado, dispensado ou encerrado", async () => {
    await proposta(ana);
    await rodar("09:00");
    await proposta(ana, { titulo: "Sem lembrete", inicio: "12:00", termino: "13:00", lembrete: false });
    await proposta(ana, { titulo: "Dispensada", inicio: "14:00", termino: "15:00" });
    await reuniao();
    const agenda = await verAgenda(db, ana, { dia: SEGUNDA, agora: CEDO });
    if (agenda.situacao !== "ok") throw new Error(agenda.situacao);
    const id = (titulo: string) =>
      agenda.agenda.dias[0].blocos.find((b) => b.titulo === titulo)!.id;
    await resolverConflito(db, ana, id("Dispensada"), { acao: "dispensar" }, { agora: CEDO });
    await registrarResultado(
      db,
      ana,
      id("Reunião"),
      { resultado: "cancelado", falha: null },
      { agora: CEDO },
    );
    await rodar("11:56");
    await rodar("13:56");
    expect(assuntos()).toEqual([]);
  });

  it("avisa de novo se o compromisso mudar de horário", async () => {
    const { id } = await reuniao();
    await rodar("13:50");
    await editarCompromisso(
      db,
      ana,
      id,
      { inicio: "16:00", termino: "17:00" },
      { agora: as("13:52") },
    );
    await rodar("13:53");
    await rodar("15:50");
    expect(assuntos()).toEqual(["Às 14h: Reunião", "Às 16h: Reunião"]);
  });

  it("avisa na véspera do que começa logo depois da meia-noite", async () => {
    await reuniao({ titulo: "Voo", dia: "2026-12-22", inicio: "00:05", termino: "02:00" });
    await rodar("23:56");
    expect(assuntos()).toEqual(["À 0h05: Voo"]);
  });

  it("se o envio falhar, tenta de novo, e um erro não segura os outros", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await proposta(ana);
    await proposta(ana, { titulo: "Ler" });
    const falhar = async (email: Email) => {
      if (email.assunto.includes("Ler")) {
        throw Object.assign(new Error("ana@exemplo.com recusado"), { code: "EENVELOPE" });
      }
      recebidos.push(email);
    };
    expect(await enviarLembretes(db, falhar, { agora: as("08:55") })).toEqual({
      enviados: 1,
      falhas: 1,
    });
    // O endereço de quem recebe não vai para o log.
    expect(log.mock.calls.flat().join()).not.toContain("ana@");
    log.mockRestore();
    await rodar("08:56");
    expect(assuntos()).toEqual(["Às 9h: Proposta", "Às 9h: Ler"]);
  });

  it("guarda qual início já foi lembrado", async () => {
    await proposta(ana);
    await rodar("08:55");
    const [bloco] = await db.select().from(blocos).where(eq(blocos.usuarioId, ana));
    expect(bloco.lembreteDe).toEqual(as("09:00"));
  });
});

describe("escreverLembrete", () => {
  const bloco = {
    id: "b1",
    tipo: "compromisso" as const,
    dia: SEGUNDA,
    inicio: as("14:00"),
    termino: as("15:00"),
    titulo: "Reunião com cliente",
    descricao: "",
    local: "https://meet.google.com/abc-defg-hij",
    pessoas: ["Ana Souza", "Carlos Lima"],
    unicaCoisa: false,
  };

  it("leva a videochamada, as pessoas e o link do bloco", () => {
    expect(escreverLembrete(bloco, "https://app.exemplo.com")).toEqual({
      assunto: "Às 14h: Reunião com cliente",
      texto: [
        "Reunião com cliente",
        "Segunda, 21 de dezembro, 14h às 15h",
        "",
        "Entrar no Google Meet: https://meet.google.com/abc-defg-hij",
        "",
        "Com quem: Ana Souza e Carlos Lima",
        "",
        "Ver no Firekeeper: https://app.exemplo.com/?bloco=b1",
        "",
      ].join("\n"),
    });
  });
  it("sem nada disso, fica só o título e o horário", () => {
    const { texto } = escreverLembrete({ ...bloco, local: "Sala 2", pessoas: [], unicaCoisa: true });
    expect(texto).toBe(
      "Reunião com cliente\nSegunda, 21 de dezembro, 14h às 15h\nÉ A Única Coisa de hoje.\n\nLocal: Sala 2\n",
    );
  });
});

describe("e-mail", () => {
  it("só liga com o servidor e o remetente", () => {
    const ambiente = { NODE_ENV: "test" } as const;
    expect(prepararEnvio(ambiente)).toBeNull();
    expect(prepararEnvio({ ...ambiente, SMTP_SERVIDOR: "smtp.exemplo.com" })).toBeNull();
    expect(
      prepararEnvio({ ...ambiente, SMTP_SERVIDOR: "smtp.exemplo.com", EMAIL_REMETENTE: "a@b.co" }),
    ).toBeTypeOf("function");
  });
  it("resume a falha só com os códigos", () => {
    expect(resumirFalha({ code: "EAUTH", responseCode: 535, message: "segredo" })).toBe("EAUTH 535");
    expect(resumirFalha(null)).toBe("erro desconhecido");
  });
});
