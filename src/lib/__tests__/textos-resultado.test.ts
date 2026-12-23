import { describe, expect, it } from "vitest";

import {
  escreverASeguir,
  escreverDecisao,
  escreverFalha,
  escreverLiberado,
  escreverPergunta,
  resultadosPossiveis,
} from "@/lib/textos-resultado";

const HOJE = "2026-12-21";
const as = (hora: string, dia = HOJE) => new Date(`${dia}T${hora}:00-03:00`);

it("mostra a falha com o motivo, e só ela", () => {
  expect(escreverFalha({ resultado: "nao_feito", motivo: "imprevisto", motivoTexto: "Choveu" })).toBe(
    "Não feito · Imprevisto",
  );
  expect(
    escreverFalha({ resultado: "parcial", motivo: "outro", motivoTexto: "Acordei tarde" }),
  ).toBe("Parcial · Acordei tarde");
  expect(escreverFalha({ resultado: "feito", motivo: null, motivoTexto: null })).toBeNull();
  expect(escreverFalha({ resultado: null, motivo: null, motivoTexto: null })).toBeNull();
});

it("diz por que o bloco deixou o horário livre", () => {
  expect(escreverLiberado({ dispensado: true, resultado: null })).toBe("Dispensada");
  expect(escreverLiberado({ dispensado: false, resultado: "cancelado" })).toBe("Cancelado");
  expect(escreverLiberado({ dispensado: false, resultado: "faltei" })).toBeNull();
});

describe("resultadosPossiveis", () => {
  const rotina = { tipo: "rotina", dia: HOJE, compromissoId: null, dispensado: false } as const;
  const compromisso = { ...rotina, tipo: "compromisso", compromissoId: "c" } as const;

  it("oferece os do tipo, até o fim de hoje", () => {
    expect(resultadosPossiveis(rotina, HOJE)).toEqual(["feito", "parcial", "nao_feito"]);
    expect(resultadosPossiveis(compromisso, HOJE)).toEqual([
      "realizado",
      "remarcado",
      "cancelado",
      "faltei",
    ]);
  });
  it("de amanhã em diante, só remarcar ou cancelar", () => {
    const amanha = { dia: "2026-12-22" };
    expect(resultadosPossiveis({ ...rotina, ...amanha }, HOJE)).toEqual([]);
    expect(resultadosPossiveis({ ...compromisso, ...amanha }, HOJE)).toEqual([
      "remarcado",
      "cancelado",
    ]);
  });
  it("não oferece nada no dispensado, nem remarcar o que foi excluído", () => {
    expect(resultadosPossiveis({ ...rotina, dispensado: true }, HOJE)).toEqual([]);
    expect(resultadosPossiveis({ ...compromisso, compromissoId: null }, HOJE)).not.toContain(
      "remarcado",
    );
  });
});

describe("escreverASeguir", () => {
  const bloco = (titulo: string, hora: string, resto = {}) => ({
    id: titulo,
    titulo,
    dia: HOJE,
    inicio: as(hora),
    dispensado: false,
    resultado: null,
    ...resto,
  });
  const proposta = bloco("Proposta", "09:00");
  const reuniao = bloco("Reunião", "14:00");
  const emails = bloco("E-mails", "16:00");
  const blocos = [emails, proposta, reuniao];

  it("mostra o próximo bloco de hoje", () => {
    expect(escreverASeguir(proposta, blocos, as("10:10"))).toBe("A seguir: Reunião, às 14h.");
  });
  it("ao encerrar antes da hora, mostra o que vem depois dele", () => {
    expect(escreverASeguir(reuniao, blocos, as("10:10"))).toBe("A seguir: E-mails, às 16h.");
  });
  it("pula o dispensado e o que já tem resultado, e para no fim do dia", () => {
    const outros = [
      bloco("Dispensado", "11:00", { dispensado: true }),
      bloco("Cancelado", "12:00", { resultado: "cancelado" as const }),
      bloco("Amanhã", "09:00", { dia: "2026-12-22", inicio: as("09:00", "2026-12-22") }),
    ];
    expect(escreverASeguir(proposta, outros, as("10:10"))).toBeNull();
  });
});

it("diz quando vai perguntar se a ação funcionou", () => {
  expect(escreverPergunta("2026-12-28")).toBe(
    "Na segunda, 28 de dezembro, eu pergunto se funcionou.",
  );
  expect(escreverPergunta("2026-12-27")).toBe(
    "No domingo, 27 de dezembro, eu pergunto se funcionou.",
  );
});

it("lembra a decisão, contando os dias de quem demorou a responder", () => {
  const acao = { acao: "Estudar às 7h.", perguntarEm: "2026-12-28" };
  expect(escreverDecisao(acao, "2026-12-28")).toBe("Há 7 dias você decidiu: “Estudar às 7h”.");
  expect(escreverDecisao(acao, "2027-01-02")).toBe("Há 12 dias você decidiu: “Estudar às 7h”.");
});
