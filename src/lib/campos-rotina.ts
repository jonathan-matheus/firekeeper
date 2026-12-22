// Confere os campos de uma rotina que chegam de fora. Não toca no banco.

export type CamposRotina = {
  titulo: string;
  descricao: string;
  diasSemana: number[];
  diasUnicaCoisa: number[];
  inicio: string;
  termino: string;
  lembrete: boolean;
};

const TITULO_MAXIMO = 120;
const DESCRICAO_MAXIMA = 5000;

// O PostgreSQL não guarda o caractere nulo em textos.
const texto = (valor: unknown, maximo: number) =>
  typeof valor === "string" && valor.trim().length <= maximo && !valor.includes("\0")
    ? valor.trim()
    : undefined;

const hora = (valor: unknown) =>
  typeof valor === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor) ? valor : undefined;

const dias = (valor: unknown) =>
  Array.isArray(valor) && valor.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    ? [...new Set(valor as number[])].sort()
    : undefined;

// Cada campo: como ler (undefined é recusado) e o que dizer quando não serve.
const CAMPOS: {
  [C in keyof CamposRotina]: [(valor: unknown) => CamposRotina[C] | undefined, string];
} = {
  titulo: [
    (v) => texto(v, TITULO_MAXIMO) || undefined,
    `Escreva um título de até ${TITULO_MAXIMO} caracteres.`,
  ],
  descricao: [
    (v) => texto(v, DESCRICAO_MAXIMA),
    `A descrição pode ter até ${DESCRICAO_MAXIMA} caracteres.`,
  ],
  diasSemana: [
    (v) => (dias(v)?.length ? dias(v) : undefined),
    "Escolha pelo menos um dia da semana, de 0 (domingo) a 6 (sábado).",
  ],
  diasUnicaCoisa: [dias, "Os dias de A Única Coisa vão de 0 (domingo) a 6 (sábado)."],
  inicio: [hora, "Informe o início no formato 07:30."],
  termino: [hora, "Informe o término no formato 07:30."],
  lembrete: [
    (v) => (typeof v === "boolean" ? v : undefined),
    "O lembrete precisa ser verdadeiro ou falso.",
  ],
};

/** Lê só os campos enviados. Devolve o texto do primeiro problema, se houver. */
export function lerCamposRotina(
  corpo: Record<string, unknown>,
): { campos: Partial<CamposRotina> } | { problema: string } {
  const campos: Record<string, unknown> = {};
  for (const [nome, [ler, problema]] of Object.entries(CAMPOS)) {
    if (corpo[nome] === undefined) continue;
    const valor = ler(corpo[nome]);
    if (valor === undefined) return { problema };
    campos[nome] = valor;
  }
  return { campos: campos as Partial<CamposRotina> };
}
