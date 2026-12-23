import { describe, expect, it } from "vitest";

import {
  acharErros,
  camposDaRotina,
  camposDoCompromisso,
  escreverQuando,
  lerPessoas,
  mudancas,
  pareceLink,
  textosDaTroca,
  trocarBase,
  valoresDaRotina,
  valoresDoBloco,
  valoresDoCompromisso,
  valoresNovos,
} from "@/lib/cadastro";

const ROTINA = {
  titulo: "Inglês",
  descricao: "",
  diasSemana: [2, 4],
  diasUnicaCoisa: [] as number[],
  inicio: "13:00",
  termino: "14:00",
  lembrete: true,
  objetivoId: null,
};
const COMPROMISSO = {
  titulo: "Reunião",
  descricao: "Apresentar a proposta.",
  dia: "2026-12-22",
  inicio: "15:00",
  termino: "16:30",
  local: "meet.google.com/abc",
  pessoas: ["Ana Souza", "Carlos Lima"],
  lembrete: false,
};
const NOVOS = valoresNovos("2026-12-22");

describe("ida e volta entre a API e o formulário", () => {
  it("não muda uma rotina que ninguém editou", () => {
    for (const diasUnicaCoisa of [[], [2], [2, 4]]) {
      const rotina = { ...ROTINA, diasUnicaCoisa };
      const valores = { ...NOVOS, ...valoresDaRotina(rotina) };
      expect(mudancas(camposDaRotina(valores, rotina), rotina)).toEqual({});
    }
  });

  it("não muda um compromisso que ninguém editou", () => {
    const valores = { ...NOVOS, ...valoresDoCompromisso(COMPROMISSO) };
    expect(mudancas(camposDoCompromisso(valores), COMPROMISSO)).toEqual({});
  });

  it("envia só o que mudou", () => {
    const valores = { ...NOVOS, ...valoresDaRotina(ROTINA), termino: "14h30" };
    expect(mudancas(camposDaRotina(valores, ROTINA), ROTINA)).toEqual({ termino: "14:30" });
  });
});

describe("A Única Coisa", () => {
  it("vale em todos os dias da rotina quando a chave é ligada", () => {
    const valores = { ...NOVOS, ...valoresDaRotina(ROTINA), unica: "todos" as const };
    expect(camposDaRotina(valores).diasUnicaCoisa).toEqual([2, 4]);
  });

  it("depois de uma troca, continua só nos dias que restaram", () => {
    const rotina = { ...ROTINA, diasSemana: [1, 2, 4], diasUnicaCoisa: [1, 2] };
    const valores = { ...NOVOS, ...valoresDaRotina(rotina) };
    expect(valores.unica).toBe("alguns");
    expect(camposDaRotina({ ...valores, diasSemana: [2, 4, 5] }, rotina).diasUnicaCoisa).toEqual([2]);
  });
});

describe("acharErros", () => {
  const certo = { ...NOVOS, titulo: "Ler", inicio: "7h", termino: "8h", diasSemana: [1] };

  it("aceita o que está certo e olha só os campos que aparecem", () => {
    expect(acharErros(certo, { diasSemana: true })).toBeNull();
    expect(acharErros({ ...certo, diasSemana: [] }, { dia: true })).toBeNull();
  });

  it("aponta cada campo que falta", () => {
    expect(acharErros({ ...NOVOS, titulo: "  ", dia: "" }, { diasSemana: true, dia: true })).toEqual({
      titulo: "Escreva um título.",
      diasSemana: "Escolha pelo menos um dia.",
      dia: "Escolha a data.",
      horario: "Informe o início e o término, como 7h30.",
      horarioEm: ["inicio", "termino"],
    });
  });

  it("recusa início igual ao término, mesmo escritos de outro jeito", () => {
    expect(acharErros({ ...certo, termino: "07:00" }, {})).toMatchObject({
      horario: "O término precisa ser diferente do início.",
    });
  });
});

it("ao trocar para só hoje, guarda o que foi digitado e traz o resto do bloco", () => {
  const rotina = valoresDaRotina(ROTINA);
  const bloco = valoresDoBloco({
    titulo: "Inglês",
    descricao: "Só leitura hoje.",
    inicio: "2026-12-22T18:00:00.000Z",
    termino: "2026-12-22T19:00:00.000Z",
  });
  const digitado = { ...NOVOS, ...rotina, titulo: "Inglês com a Bia" };
  const soHoje = trocarBase(digitado, rotina, bloco);
  expect(soHoje).toMatchObject({
    titulo: "Inglês com a Bia",
    descricao: "Só leitura hoje.",
    inicio: "15h",
    termino: "16h",
  });
  expect(trocarBase(soHoje, bloco, rotina)).toEqual(digitado);
});

it("lê as pessoas separadas por vírgula ou por e", () => {
  expect(lerPessoas("Ana Souza, Bruno Reis e Eva Lima")).toEqual(["Ana Souza", "Bruno Reis", "Eva Lima"]);
  expect(lerPessoas(" , ")).toEqual([]);
});

it("reconhece um link", () => {
  for (const link of ["https://exemplo.com/a", "meet.google.com/abc-defg-hij", "exemplo.com"]) {
    expect(pareceLink(link)).toBe(true);
  }
  for (const texto of ["", "Av. Brasil, 100", "Sala 2", "Escritório"]) {
    expect(pareceLink(texto)).toBe(false);
  }
});

it("escreve quando a rotina e o compromisso acontecem", () => {
  expect(escreverQuando(ROTINA)).toBe("terça e quinta, 13h às 14h");
  expect(escreverQuando(COMPROMISSO)).toBe("terça, 15h às 16h30");
});

describe("textosDaTroca", () => {
  const nova = { ...ROTINA, diasUnicaCoisa: [2, 4] };

  it("com uma rotina em todos os dias", () => {
    expect(textosDaTroca(nova, [{ id: "a", titulo: "Escrever a proposta", dias: [2, 4] }])).toEqual({
      apoio: "Terça e quinta já têm: Escrever a proposta",
      trocar: "Trocar por Inglês",
      trocarApoio: "Só na terça e na quinta",
      manter: "Manter Escrever a proposta",
      manterApoio: "Inglês fica como rotina comum",
      restam: [],
    });
  });

  it("não repete o dia ocupado por duas rotinas que são a mesma coisa", () => {
    const conflitos = [
      { id: "a", titulo: "Curso cedo", dias: [2] },
      { id: "b", titulo: "Curso à tarde", dias: [2] },
    ];
    expect(textosDaTroca(nova, conflitos).trocarApoio).toBe("Só na terça");
  });

  it("com mais de uma rotina, e um dia que continua livre", () => {
    const rotina = { ...nova, diasSemana: [0, 2, 4], diasUnicaCoisa: [0, 2, 4] };
    const conflitos = [
      { id: "a", titulo: "Ler", dias: [2] },
      { id: "b", titulo: "Escrever", dias: [0] },
    ];
    expect(textosDaTroca(rotina, conflitos)).toMatchObject({
      apoio: "Terça já tem: Ler. Domingo já tem: Escrever",
      trocarApoio: "Só na terça e no domingo",
      manter: "Manter como está",
      manterApoio: "Inglês fica só na quinta",
      restam: [4],
    });
  });
});
