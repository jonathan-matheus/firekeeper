// Confere os campos de um objetivo que chegam de fora. Não toca no banco.

import { lerCampos, texto, type Leitores } from "@/lib/campos";

export type CamposPasso = {
  /** Só na edição: o passo que já existe. Sem ele, é um passo novo. */
  id?: string;
  titulo: string;
  quantidade?: number;
};
export type CamposObjetivo = {
  titulo: string;
  /** O mês, como "2029-12". */
  prazo: string;
  passos: CamposPasso[];
};

const TITULO_MAXIMO = 120;
export const PASSOS_MAXIMO = 50;
export const QUANTIDADE_MAXIMA = 999;

const inteiro = (valor: unknown, minimo: number) =>
  Number.isInteger(valor) && (valor as number) >= minimo && (valor as number) <= QUANTIDADE_MAXIMA
    ? (valor as number)
    : undefined;

/** Quantas vezes o passo já foi feito, de 0 em diante. */
export const lerFeitos = (valor: unknown) => inteiro(valor, 0);

/**
 * O formulário tem só o texto do passo, e a tela conta "2 de 3". O número vem do
 * próprio texto, quando segue o verbo: "Enviar 3 propostas". Assim, "Ler o
 * capítulo 3" e "Faturar 10 mil reais" continuam sendo feitos de uma vez.
 */
export function quantidadeDoTitulo(titulo: string): number | undefined {
  const achado = /^\p{L}+ (\d{1,3}) (?!mil\b|milh)\p{L}/iu.exec(titulo);
  return achado ? inteiro(Number(achado[1]), 1) : undefined;
}

function passo(valor: unknown): CamposPasso | undefined {
  if (!valor || typeof valor !== "object") return undefined;
  const { id, titulo, quantidade } = valor as Record<string, unknown>;
  const lido = texto(titulo, TITULO_MAXIMO);
  if (!lido) return undefined;
  if (id !== undefined && typeof id !== "string") return undefined;
  if (quantidade !== undefined && !inteiro(quantidade, 1)) return undefined;
  return { id, titulo: lido, quantidade: quantidade as number | undefined };
}

function passos(valor: unknown) {
  if (!Array.isArray(valor) || !valor.length || valor.length > PASSOS_MAXIMO) return undefined;
  const lidos = valor.map(passo);
  return lidos.every((p) => p !== undefined) ? lidos : undefined;
}

const LEITORES: Leitores<CamposObjetivo> = {
  titulo: [
    (v) => texto(v, TITULO_MAXIMO) || undefined,
    `Escreva o objetivo com até ${TITULO_MAXIMO} caracteres.`,
  ],
  prazo: [
    (v) => (typeof v === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(v) ? v : undefined),
    "Informe o mês do prazo no formato 2029-12.",
  ],
  passos: [
    passos,
    `Envie de 1 a ${PASSOS_MAXIMO} passos, cada um com um título de até ${TITULO_MAXIMO} caracteres e, se quiser, uma quantidade de 1 a ${QUANTIDADE_MAXIMA}.`,
  ],
};

export const lerCamposObjetivo = (corpo: Record<string, unknown>) => lerCampos(LEITORES, corpo);
