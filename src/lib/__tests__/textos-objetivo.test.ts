import { describe, expect, it } from "vitest";

import type { Objetivo } from "../objetivos";
import { acharCaminho, acharFoco, escreverFoco, escreverMes, mesesParaEscolher } from "../textos-objetivo";

it("escreve o mês do prazo", () => {
  expect(escreverMes("2029-12")).toBe("dezembro de 2029");
  expect(escreverMes("2027-03")).toBe("março de 2027");
});

describe("mesesParaEscolher", () => {
  it("começa no mês atual e vai até dez anos depois", () => {
    const anos = mesesParaEscolher("2026-11");
    expect(anos[0]).toEqual({
      nome: "2026",
      opcoes: [
        { valor: "2026-11", texto: "Novembro de 2026" },
        { valor: "2026-12", texto: "Dezembro de 2026" },
      ],
    });
    expect(anos).toHaveLength(11);
    expect(anos.at(-1)!.opcoes.at(-1)!.valor).toBe("2036-12");
  });
  it("mantém o prazo gravado que já passou, sem repetir os outros", () => {
    const anos = mesesParaEscolher("2026-12", "2026-05");
    expect(anos[0].opcoes.map((o) => o.valor)).toEqual(["2026-05", "2026-12"]);
    expect(mesesParaEscolher("2026-12", "2026-12")[0].opcoes).toHaveLength(1);
  });
});

describe("o foco", () => {
  // 9h às 11h em Maceió.
  const bloco = {
    dia: "2026-12-22",
    inicio: new Date("2026-12-22T12:00:00Z"),
    termino: new Date("2026-12-22T14:00:00Z"),
    unicaCoisa: true,
    dispensado: false,
    resultado: null as string | null,
  };
  const agora = new Date("2026-12-22T13:00:00Z");

  it("é A Única Coisa que ainda está por fazer", () => {
    expect(acharFoco([{ ...bloco, unicaCoisa: false }, bloco], agora)).toBe(bloco);
    for (const mudanca of [{ dispensado: true }, { resultado: "feito" }, { termino: agora }]) {
      expect(acharFoco([{ ...bloco, ...mudanca }], agora)).toBeNull();
    }
  });
  it("diz o dia e o horário reservado", () => {
    expect(escreverFoco(bloco, "2026-12-22")).toEqual({
      pergunta: "O que, se eu fizer hoje, deixa todo o resto mais fácil?",
      reservado: "Reservado: hoje, 9h às 11h",
    });
    expect(escreverFoco(bloco, "2026-12-21")).toEqual({
      pergunta: "O que, se eu fizer amanhã, deixa todo o resto mais fácil?",
      reservado: "Reservado: terça, 9h às 11h",
    });
  });
});

describe("acharCaminho", () => {
  const passo = { id: "p1", titulo: "Enviar 3 propostas", quantidade: 3, feitos: 2 };
  const objetivo: Objetivo = {
    id: "o1",
    titulo: "Viver da minha empresa",
    prazo: "2029-12",
    passos: [{ ...passo, situacao: "atual" }],
  };
  const bloco = { titulo: "Escrever a proposta", rotinaId: "r1" };
  const rotinas = [{ id: "r1", objetivoId: "o1" }];

  it("vai do bloco ao objetivo, passando pelo passo atual", () => {
    expect(acharCaminho(bloco, rotinas, objetivo)).toEqual({
      hoje: "Escrever a proposta",
      passo: "Enviar 3 propostas · 2 de 3",
      objetivo: "Viver da minha empresa",
    });
    const pronto: Objetivo = { ...objetivo, passos: [{ ...passo, feitos: 3, situacao: "concluido" }] };
    expect(acharCaminho(bloco, rotinas, pronto)?.passo).toBe("Todos os passos concluídos");
  });
  it("não existe sem uma rotina ligada", () => {
    expect(acharCaminho(undefined, rotinas, objetivo)).toBeNull();
    expect(acharCaminho({ ...bloco, rotinaId: null }, rotinas, objetivo)).toBeNull();
    expect(acharCaminho(bloco, [{ id: "r1", objetivoId: null }], objetivo)).toBeNull();
    expect(acharCaminho(bloco, rotinas, null)).toBeNull();
  });
});
