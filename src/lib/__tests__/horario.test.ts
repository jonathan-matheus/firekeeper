import { describe, expect, it } from "vitest";

import {
  escreverDia,
  escreverDias,
  escreverDuracao,
  escreverHora,
  lerHora,
  noFuso,
} from "@/lib/horario";

describe("lerHora", () => {
  it.each([
    ["7", "07:00"],
    ["13h", "13:00"],
    ["7h30", "07:30"],
    ["7h30min", "07:30"],
    [" 07:30 ", "07:30"],
    ["730", "07:30"],
    ["1330", "13:30"],
    ["0h", "00:00"],
    ["23:59", "23:59"],
  ])("entende %j", (texto, hora) => expect(lerHora(texto)).toBe(hora));

  it.each(["", "24h", "7h60", "7h3", "2460", "sete", "7:30:00", "-1"])("recusa %j", (texto) =>
    expect(lerHora(texto)).toBeNull(),
  );
});

it("escreve a hora do jeito que ela volta a ser lida", () => {
  expect(escreverHora("07:30")).toBe("7h30");
  expect(escreverHora("13:00")).toBe("13h");
  expect(escreverHora("00:05")).toBe("0h05");
  expect(lerHora(escreverHora("00:05"))).toBe("00:05");
});

it("calcula a duração, até depois da meia-noite", () => {
  expect(escreverDuracao("13:00", "14:00")).toBe("1h");
  expect(escreverDuracao("13:00", "14:05")).toBe("1h05");
  expect(escreverDuracao("13:00", "13:45")).toBe("45min");
  expect(escreverDuracao("23:00", "01:00")).toBe("2h");
});

it("mostra um momento no fuso do usuário, e não no do servidor", () => {
  expect(noFuso("2026-12-23T01:30:00.000Z")).toEqual({ dia: "2026-12-22", hora: "22:30" });
  expect(noFuso(new Date("2026-12-23T03:00:00.000Z"))).toEqual({ dia: "2026-12-23", hora: "00:00" });
});

it("escreve o dia", () => {
  expect(escreverDia("2026-12-23")).toBe("Quarta, 23 de dezembro");
  expect(escreverDia("2027-03-01")).toBe("Segunda, 1 de março");
});

it.each([
  [[2, 4], "terça e quinta"],
  [[1, 2, 3, 4], "segunda a quinta"],
  [[0, 5, 6], "sexta a domingo"],
  [[1, 3, 5], "segunda, quarta e sexta"],
  [[6, 0], "sábado e domingo"],
  [[0], "domingo"],
  [[0, 1, 2, 3, 4, 5, 6], "todos os dias"],
])("escreve os dias %j", (dias, texto) => expect(escreverDias(dias)).toBe(texto));
