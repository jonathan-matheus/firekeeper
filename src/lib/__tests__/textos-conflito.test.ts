import { expect, it } from "vitest";

import { textosDoConflito } from "@/lib/textos-conflito";

const as = (hora: string) => new Date(`2026-12-24T${hora}:00-03:00`);
const CONFLITO = {
  dia: "2026-12-24",
  blocoId: "r",
  compromissoBlocoIds: ["c"],
  titulos: ["Dentista"],
  encontro: as("09:00"),
  sugestao: { inicio: as("10:00"), termino: as("12:00") },
};

it("descreve o conflito e as três saídas", () => {
  expect(textosDoConflito(CONFLITO, "Escrever a proposta")).toEqual({
    deLonge: "Quinta, 9h: dois blocos",
    titulo: "Dois blocos às 9h",
    apoio: "Quinta: Dentista e Escrever a proposta",
    mover: "Quinta, das 10h às 12h",
    manter: "Manter os dois",
    feito: {
      mover: "Movida para 10h às 12h",
      dispensar: "Rotina dispensada neste dia",
      manter: "Os dois ficam às 9h",
    },
  });
});

it("com mais compromissos, de madrugada e sem horário livre", () => {
  const textos = textosDoConflito(
    { ...CONFLITO, titulos: ["Voo", "Táxi"], encontro: as("01:30"), sugestao: null },
    "Dormir",
  );
  expect(textos).toMatchObject({
    titulo: "Três blocos à 1h30",
    apoio: "Quinta: Voo, Táxi e Dormir",
    mover: "Não há horário livre neste dia",
    manter: "Manter todos",
  });
});
