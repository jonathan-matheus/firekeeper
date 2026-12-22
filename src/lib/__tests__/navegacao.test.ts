import { expect, it } from "vitest";

import { TELAS, telaAtiva } from "@/lib/navegacao";

const ativas = (caminho: string) =>
  TELAS.filter((tela) => telaAtiva(caminho, tela.caminho)).map((tela) => tela.nome);

it("marca só a tela atual", () => {
  expect(ativas("/")).toEqual(["Hoje"]);
  expect(ativas("/semana")).toEqual(["Semana"]);
  expect(ativas("/semana/2026-12-21")).toEqual(["Semana"]);
  expect(ativas("/semanario")).toEqual([]);
  expect(ativas("/login")).toEqual([]);
});
