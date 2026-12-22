import { describe, expect, it } from "vitest";

import {
  acharDestaque,
  escreverContagem,
  minutosNoDia,
  montarSemana,
  posicionar,
  progresso,
} from "@/lib/linha-do-tempo";

const DIA = "2026-12-22";
const as = (hora: string, dia = DIA) => new Date(`${dia}T${hora}:00-03:00`);
const bloco = (titulo: string, inicio: string, termino: string, resto = {}) => ({
  titulo,
  inicio: as(inicio),
  termino: as(termino),
  unicaCoisa: false,
  dispensado: false,
  resultado: null as string | null,
  ...resto,
});

describe("acharDestaque", () => {
  const unica = bloco("Proposta", "09:00", "11:00", { unicaCoisa: true });
  const dentista = bloco("Dentista", "09:30", "10:00");
  const ler = bloco("Ler", "08:00", "09:00");
  const quem = (blocos: ReturnType<typeof bloco>[], hora: string) => {
    const destaque = acharDestaque(blocos, as(hora));
    return destaque && [destaque.bloco.titulo, destaque.comecou];
  };

  it("mostra o que está acontecendo, do início até antes do término", () => {
    expect(quem([ler, unica], "08:00")).toEqual(["Ler", true]);
    expect(quem([ler, unica], "09:00")).toEqual(["Proposta", true]);
  });
  it("passa para o próximo quando o bloco já foi encerrado", () => {
    expect(quem([{ ...unica, resultado: "feito" }, dentista], "09:40")).toEqual(["Dentista", true]);
    expect(quem([{ ...unica, resultado: "feito" }], "08:00")).toBeNull();
  });
  it("com dois ao mesmo tempo, prefere A Única Coisa e depois o mais recente", () => {
    expect(quem([unica, dentista], "09:40")).toEqual(["Proposta", true]);
    expect(quem([{ ...unica, unicaCoisa: false }, dentista], "09:40")).toEqual(["Dentista", true]);
  });
  it("sem nenhum agora, mostra A Única Coisa que ainda vem", () => {
    expect(quem([ler, unica], "07:00")).toEqual(["Proposta", false]);
    expect(quem([ler], "07:00")).toBeNull();
    expect(quem([ler, unica], "11:00")).toBeNull();
  });
  it("não mostra o dispensado", () => {
    expect(quem([{ ...unica, dispensado: true }, dentista], "09:40")).toEqual(["Dentista", true]);
    expect(quem([{ ...unica, dispensado: true }], "07:00")).toBeNull();
  });
});

it("escreve a contagem, sem passar de zero", () => {
  expect(escreverContagem(as("11:00"), new Date(as("10:10").getTime() + 48_000))).toBe("00:49:12");
  expect(escreverContagem(as("11:00"), new Date(as("11:00").getTime() - 1))).toBe("00:00:01");
  expect(escreverContagem(as("11:00"), as("12:00"))).toBe("00:00:00");
});

it("diz quanto do bloco já passou", () => {
  const b = bloco("Proposta", "09:00", "11:00");
  expect(progresso(b, as("09:30"))).toBe(0.25);
  expect(progresso(b, as("08:00"))).toBe(0);
  expect(progresso(b, as("12:00"))).toBe(1);
});

it("conta os minutos no fuso do usuário, até fora do dia", () => {
  expect(minutosNoDia(as("22:30"), DIA)).toBe(22.5 * 60);
  expect(minutosNoDia(as("23:00", "2026-12-21"), DIA)).toBe(-60);
  expect(minutosNoDia(as("01:00", "2026-12-23"), DIA)).toBe(25 * 60);
});

describe("posicionar", () => {
  const resumo = (blocos: ReturnType<typeof bloco>[]) =>
    posicionar(blocos, DIA).itens.map((i) => [i.bloco.titulo, i.inicio / 60, i.duracao, i.coluna, i.colunas]);

  it("vai da primeira à última hora inteira", () => {
    const { de, ate } = posicionar([bloco("a", "07:30", "08:00"), bloco("b", "18:00", "18:40")], DIA);
    expect([de, ate]).toEqual([7, 19]);
  });
  it("divide a largura só entre os que se encontram", () => {
    expect(
      resumo([
        bloco("a", "09:00", "11:00"),
        bloco("b", "09:30", "10:00"),
        bloco("c", "10:00", "11:00"),
        bloco("d", "11:00", "12:00"),
      ]),
    ).toEqual([
      ["a", 9, 120, 0, 2],
      ["b", 9.5, 30, 1, 2],
      ["c", 10, 60, 1, 2],
      ["d", 11, 60, 0, 1],
    ]);
  });
  it("corta na meia-noite dos dois lados e não deixa um bloco pequeno demais", () => {
    const ontem = { ...bloco("ontem", "00:00", "01:00"), inicio: as("23:00", "2026-12-21") };
    const tarde = { ...bloco("tarde", "23:50", "00:00"), termino: as("02:00", "2026-12-23") };
    expect(resumo([tarde, ontem, bloco("curto", "12:00", "12:10")])).toEqual([
      ["ontem", 0, 60, 0, 1],
      ["curto", 12, 30, 0, 1],
      ["tarde", 23.5, 30, 0, 1],
    ]);
  });
});

describe("montarSemana", () => {
  const dormir = {
    titulo: "Dormir",
    tipo: "rotina",
    dia: "2026-12-21",
    inicio: as("22:00", "2026-12-21"),
    termino: as("06:00"),
  };
  const resumo = (blocos: (typeof dormir)[]) => {
    const { dias, de, ate } = montarSemana(blocos, ["2026-12-21", DIA, "2026-12-23"]);
    return { de, ate, dias: dias.map((d) => d.itens.map((i) => [i.inicio / 60, i.duracao / 60])) };
  };

  it("sem nada fora do comum, vai das 7h às 19h", () => {
    const ler = { ...dormir, dia: DIA, inicio: as("08:00"), termino: as("09:00") };
    expect(resumo([ler])).toEqual({ de: 7, ate: 19, dias: [[], [[8, 1]], []] });
  });
  it("divide nos dois dias o que passa da meia-noite", () => {
    expect(resumo([dormir])).toEqual({ de: 0, ate: 24, dias: [[[22, 2]], [[0, 6]], []] });
  });
  it("põe o compromisso por cima da rotina só se o nome dela continua à vista", () => {
    const item = (tipo: string, inicio: string, termino: string) => ({
      dia: DIA,
      tipo,
      inicio: as(inicio),
      termino: as(termino),
    });
    const proposta = item("rotina", "09:00", "11:00");
    const ver = (...outros: ReturnType<typeof item>[]) =>
      montarSemana([proposta, ...outros], [DIA]).dias[0].itens.map((i) => [i.sobreposicao, i.colunas]);
    expect(ver(item("compromisso", "09:00", "10:00"))).toEqual([
      ["embaixo_texto_no_fim", 1],
      ["por_cima", 1],
    ]);
    expect(ver(item("compromisso", "10:00", "11:30"))).toEqual([
      ["embaixo", 1],
      ["por_cima", 1],
    ]);
    const ladoALado = [[null, 2], [null, 2]];
    expect(ver(item("compromisso", "09:30", "10:30"))).toEqual(ladoALado);
    expect(ver(item("rotina", "09:00", "10:00"))).toEqual(ladoALado);
    expect(
      ver(item("compromisso", "09:00", "09:30"), item("compromisso", "10:00", "10:30")),
    ).toEqual([[null, 2], [null, 2], [null, 2]]);
  });
  it("o que acaba à meia-noite não aparece no dia seguinte", () => {
    expect(resumo([{ ...dormir, termino: as("00:00") }]).dias).toEqual([[[22, 2]], [], []]);
  });
});
