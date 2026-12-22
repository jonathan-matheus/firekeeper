// Confere os campos de um compromisso que chegam de fora.

import { COMUNS, dia, lerCampos, texto, type Leitores } from "@/lib/campos";

export type CamposCompromisso = {
  titulo: string;
  descricao: string;
  /** O dia em que começa, no fuso do usuário. */
  dia: string;
  inicio: string;
  termino: string;
  /** Um endereço ou um link, no mesmo campo. */
  local: string;
  pessoas: string[];
  lembrete: boolean;
};

const LOCAL_MAXIMO = 500;
const PESSOAS_MAXIMO = 50;
const NOME_MAXIMO = 120;

function pessoas(valor: unknown) {
  if (!Array.isArray(valor) || valor.length > PESSOAS_MAXIMO) return undefined;
  const nomes = valor.map((nome) => texto(nome, NOME_MAXIMO));
  return nomes.every((nome) => nome) ? (nomes as string[]) : undefined;
}

const LEITORES: Leitores<CamposCompromisso> = {
  ...COMUNS,
  dia: [dia, "Informe um dia que exista, no formato 2026-12-31."],
  local: [
    (v) => texto(v, LOCAL_MAXIMO),
    `O link ou local pode ter até ${LOCAL_MAXIMO} caracteres.`,
  ],
  pessoas: [
    pessoas,
    `Envie até ${PESSOAS_MAXIMO} pessoas, com nomes de até ${NOME_MAXIMO} caracteres.`,
  ],
};

export const lerCamposCompromisso = (corpo: Record<string, unknown>) =>
  lerCampos(LEITORES, corpo);
