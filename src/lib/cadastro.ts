// O que o formulário de cadastro faz com os campos antes de chamar a API. Nada
// aqui decide sozinho: a API confere tudo de novo. Não toca no banco nem na tela.

import type { CamposCompromisso } from "@/lib/campos-compromisso";
import type { CamposRotina } from "@/lib/campos-rotina";
import {
  escreverDia,
  escreverDias,
  escreverHora,
  juntar,
  lerHora,
  maiuscula,
  noFuso,
} from "@/lib/horario";
import { lerLink } from "@/lib/links";
import type { ConflitoUnica } from "@/lib/rotinas";

/** Os campos como aparecem na tela. Rotina e compromisso usam o mesmo formulário. */
export type Valores = {
  titulo: string;
  descricao: string;
  inicio: string;
  termino: string;
  lembrete: boolean;
  objetivoId: string | null;
  diasSemana: number[];
  /**
   * "alguns": depois de uma troca, a rotina é A Única Coisa só em parte dos dias.
   * Continua assim até a pessoa mexer na chave.
   */
  unica: "nao" | "alguns" | "todos";
  dia: string;
  local: string;
  pessoas: string;
};

export type Erros = Partial<Record<"titulo" | "diasSemana" | "dia" | "horario", string>> & {
  /** Qual dos dois horários destacar. */
  horarioEm?: ("inicio" | "termino")[];
};

export const valoresNovos = (hoje: string): Valores => ({
  titulo: "",
  descricao: "",
  inicio: "",
  termino: "",
  lembrete: true,
  objetivoId: null,
  diasSemana: [],
  unica: "nao",
  dia: hoje,
  local: "",
  pessoas: "",
});

export const valoresDaRotina = (r: CamposRotina): Partial<Valores> => ({
  titulo: r.titulo,
  descricao: r.descricao,
  inicio: escreverHora(r.inicio),
  termino: escreverHora(r.termino),
  lembrete: r.lembrete,
  objetivoId: r.objetivoId,
  diasSemana: r.diasSemana,
  unica: !r.diasUnicaCoisa.length
    ? "nao"
    : r.diasUnicaCoisa.length < r.diasSemana.length
      ? "alguns"
      : "todos",
});

export const valoresDoCompromisso = (c: CamposCompromisso): Partial<Valores> => ({
  titulo: c.titulo,
  descricao: c.descricao,
  inicio: escreverHora(c.inicio),
  termino: escreverHora(c.termino),
  lembrete: c.lembrete,
  dia: c.dia,
  local: c.local,
  pessoas: juntar(c.pessoas),
});

type Bloco = { titulo: string; descricao: string; inicio: string; termino: string };

/** O bloco de hoje, para "só hoje". Os horários dele chegam em UTC. */
export const valoresDoBloco = (b: Bloco): Partial<Valores> => ({
  titulo: b.titulo,
  descricao: b.descricao,
  inicio: escreverHora(noFuso(b.inicio).hora),
  termino: escreverHora(noFuso(b.termino).hora),
});

/**
 * Passa de "de hoje em diante" para "só hoje", ou o contrário: o que a pessoa
 * já digitou fica, e o resto mostra os dados do outro lado.
 */
export function trocarBase(
  atuais: Valores,
  de: Partial<Valores>,
  para: Partial<Valores>,
): Valores {
  const novos: Partial<Valores> = {};
  for (const campo of ["titulo", "descricao", "inicio", "termino"] as const) {
    if (atuais[campo] === de[campo] && para[campo] !== undefined) novos[campo] = para[campo];
  }
  return { ...atuais, ...novos };
}

/** Os problemas que dá para ver sem perguntar à API, um por campo. */
export function acharErros(
  valores: Valores,
  mostra: { diasSemana?: boolean; dia?: boolean },
): Erros | null {
  const erros: Erros = {};
  if (!valores.titulo.trim()) erros.titulo = "Escreva um título.";
  if (mostra.diasSemana && !valores.diasSemana.length) {
    erros.diasSemana = "Escolha pelo menos um dia.";
  }
  if (mostra.dia && !valores.dia) erros.dia = "Escolha a data.";

  const semHora = (["inicio", "termino"] as const).filter((campo) => !lerHora(valores[campo]));
  if (semHora.length) {
    const quais = semHora.map((campo) => (campo === "inicio" ? "o início" : "o término"));
    erros.horario = `Informe ${juntar(quais)}, como 7h30.`;
    erros.horarioEm = semHora;
  } else if (lerHora(valores.inicio) === lerHora(valores.termino)) {
    erros.horario = "O término precisa ser diferente do início.";
    erros.horarioEm = ["termino"];
  }
  return Object.keys(erros).length ? erros : null;
}

const comuns = (v: Valores) => ({
  titulo: v.titulo.trim(),
  descricao: v.descricao.trim(),
  // Só é chamado depois de acharErros(), que garante os dois.
  inicio: lerHora(v.inicio)!,
  termino: lerHora(v.termino)!,
});

export const camposDoBloco = comuns;

export function camposDaRotina(
  v: Valores,
  original?: Pick<CamposRotina, "diasUnicaCoisa">,
): CamposRotina {
  const unica = {
    nao: [],
    alguns: (original?.diasUnicaCoisa ?? []).filter((dia) => v.diasSemana.includes(dia)),
    todos: v.diasSemana,
  };
  return {
    ...comuns(v),
    diasSemana: v.diasSemana,
    diasUnicaCoisa: unica[v.unica],
    lembrete: v.lembrete,
    objetivoId: v.objetivoId,
  };
}

export const camposDoCompromisso = (v: Valores): CamposCompromisso => ({
  ...comuns(v),
  dia: v.dia,
  local: v.local.trim(),
  pessoas: lerPessoas(v.pessoas),
  lembrete: v.lembrete,
});

/** Só os campos que mudaram. */
export function mudancas<Campos extends object>(novos: Campos, originais: NoInfer<Campos>) {
  const diferentes = Object.entries(novos).filter(
    ([campo, valor]) =>
      JSON.stringify(valor) !== JSON.stringify(originais[campo as keyof Campos]),
  );
  return Object.fromEntries(diferentes) as Partial<Campos>;
}

/** "Ana, Bruno e Carlos" vira uma lista de nomes. */
export const lerPessoas = (texto: string) =>
  texto
    .split(/[,;\n]|\s+e\s+/)
    .map((nome) => nome.trim())
    .filter(Boolean);

/** Diz se o texto é um endereço da internet, com ou sem "https://". */
export const pareceLink = (texto: string) => lerLink(texto) !== null;

/** "7h às 8h" */
export const escreverPeriodo = ({ inicio, termino }: Pick<Bloco, "inicio" | "termino">) =>
  `${escreverHora(inicio)} às ${escreverHora(termino)}`;

/** "segunda a quinta, 7h às 8h", ou "terça, 15h às 16h" num compromisso. */
export function escreverQuando(item: CamposRotina | CamposCompromisso) {
  const dias =
    "dia" in item
      ? escreverDia(item.dia).split(",")[0].toLowerCase()
      : escreverDias(item.diasSemana);
  return `${dias}, ${escreverPeriodo(item)}`;
}

/** Os textos da folha "Trocar A Única Coisa?". */
export function textosDaTroca(rotina: CamposRotina, conflitos: ConflitoUnica[]) {
  // Duas rotinas que são a mesma coisa podem ocupar o mesmo dia.
  const dias = [...new Set(conflitos.flatMap((c) => c.dias))];
  const restam = rotina.diasUnicaCoisa.filter((dia) => !dias.includes(dia));
  const nos = (quais: number[]) =>
    // "na terça e na quinta", "no sábado"
    juntar(
      emOrdem(quais).map((dia) => `${dia === 0 || dia === 6 ? "no" : "na"} ${escreverDias([dia])}`),
    );
  return {
    apoio: conflitos
      .map((c) => {
        const verbo = c.dias.length > 1 ? "já têm" : "já tem";
        return `${maiuscula(juntar(emOrdem(c.dias).map((d) => escreverDias([d]))))} ${verbo}: ${c.titulo}`;
      })
      .join(". "),
    trocar: `Trocar por ${rotina.titulo}`,
    trocarApoio: dias.length === 7 ? "Em todos os dias" : `Só ${nos(dias)}`,
    manter: conflitos.length === 1 ? `Manter ${conflitos[0].titulo}` : "Manter como está",
    manterApoio: restam.length
      ? `${rotina.titulo} fica só ${nos(restam)}`
      : `${rotina.titulo} fica como rotina comum`,
    /** Os dias que sobram para a rotina se a pessoa mantiver as outras. */
    restam,
  };
}

const emOrdem = (dias: number[]) => [...dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
