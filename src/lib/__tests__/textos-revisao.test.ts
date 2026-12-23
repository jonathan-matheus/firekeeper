import { expect, it } from "vitest";

import {
  escreverDiferenca,
  escreverLeitura,
  escreverNotas,
  escreverOrigem,
} from "../textos-revisao";

it("escreve a diferença em pontos, com o sinal", () => {
  expect([6, -1, 0].map(escreverDiferenca)).toEqual(["+6 pontos", "−1 ponto", null]);
});

it("explica o que ficou fora da conta e o que contou sem resultado", () => {
  expect(escreverNotas({ dispensados: 0, semResultado: 0 })).toEqual([]);
  expect(escreverNotas({ dispensados: 2, semResultado: 1 })).toEqual([
    "2 blocos dispensados por conflito não entram na conta.",
    "1 bloco sem resultado conta como não cumprido.",
  ]);
  expect(escreverNotas({ dispensados: 1, semResultado: 3 })).toEqual([
    "1 bloco dispensado por conflito não entra na conta.",
    "3 blocos sem resultado contam como não cumpridos.",
  ]);
});

it("só tira uma leitura do motivo que se repete", () => {
  const motivo = "interrupcao" as const;
  const horario = { inicio: "09:00", termino: "11:30" };
  expect(escreverLeitura([])).toBeNull();
  expect(escreverLeitura([{ motivo, texto: null, vezes: 1, horario: null }])).toBeNull();
  expect(escreverLeitura([{ motivo, texto: null, vezes: 3, horario }])).toBe(
    "Interrupção apareceu 3 vezes, todas entre 9h e 11h30.",
  );
  expect(escreverLeitura([{ motivo, texto: null, vezes: 2, horario }])).toContain("as duas entre");
  expect(escreverLeitura([{ motivo, texto: null, vezes: 2, horario: null }])).toBe(
    "Interrupção apareceu 2 vezes, em horários diferentes.",
  );
  expect(
    escreverLeitura([{ motivo: "outro", texto: "Acordei tarde", vezes: 2, horario: null }]),
  ).toContain("Acordei tarde apareceu 2 vezes");
});

it("diz de onde veio cada ação", () => {
  const bloco = { titulo: "Ler", dia: "2026-12-14" };
  expect(escreverOrigem({ ...bloco, resultado: "nao_feito" })).toBe(
    "Depois de “Ler” não feito, em 14 de dezembro",
  );
  expect(escreverOrigem({ ...bloco, resultado: "faltei" })).toBe(
    "Depois de faltar em “Ler”, em 14 de dezembro",
  );
});
