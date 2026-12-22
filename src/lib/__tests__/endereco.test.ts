import { expect, it } from "vitest";

import { montarEndereco } from "@/lib/endereco";

it("guarda o dia e troca o que está aberto por cima da tela", () => {
  const atual = new URLSearchParams("dia=2026-12-24&bloco=1");
  expect(montarEndereco("/semana", atual)).toBe("/semana?dia=2026-12-24");
  expect(montarEndereco("/semana", atual, { rotina: "2" })).toBe("/semana?dia=2026-12-24&rotina=2");
  expect(montarEndereco("/", new URLSearchParams("bloco=1"))).toBe("/");
});
