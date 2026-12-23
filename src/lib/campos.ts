// Peças para conferir os campos que chegam de fora. Nada aqui toca no banco.
// Cada leitor devolve o valor pronto para guardar, ou undefined se não servir.

// O PostgreSQL não guarda o caractere nulo em textos.
export const texto = (valor: unknown, maximo: number) =>
  typeof valor === "string" && valor.trim().length <= maximo && !valor.includes("\0")
    ? valor.trim()
    : undefined;

export const hora = (valor: unknown) =>
  typeof valor === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor) ? valor : undefined;

/** O id de uma linha do banco. Outro formato faria a consulta falhar. */
export const uuid = (valor: unknown) =>
  typeof valor === "string" && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(valor)
    ? valor
    : undefined;

/** Um dia que existe, como "2026-12-22", de 2000 a 2099. */
export function dia(valor: unknown) {
  if (typeof valor !== "string" || !/^20\d\d-\d\d-\d\d$/.test(valor)) return undefined;
  // O JavaScript transforma 30 de fevereiro em março: se mudou, o dia não existe.
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(valor) ? valor : undefined;
}

const TITULO_MAXIMO = 120;
const DESCRICAO_MAXIMA = 5000;

/** Para cada campo: como ler e o que dizer quando não serve. */
export type Leitores<Campos> = {
  [C in keyof Campos]: [(valor: unknown) => Campos[C] | undefined, string];
};

type CamposComuns = {
  titulo: string;
  descricao: string;
  inicio: string;
  termino: string;
  lembrete: boolean;
};

/** Os campos que rotina e compromisso têm em comum. */
export const COMUNS: Leitores<CamposComuns> = {
  titulo: [
    (v) => texto(v, TITULO_MAXIMO) || undefined,
    `Escreva um título de até ${TITULO_MAXIMO} caracteres.`,
  ],
  descricao: [
    (v) => texto(v, DESCRICAO_MAXIMA),
    `A descrição pode ter até ${DESCRICAO_MAXIMA} caracteres.`,
  ],
  inicio: [hora, "Informe o início no formato 07:30."],
  termino: [hora, "Informe o término no formato 07:30."],
  lembrete: [
    (v) => (typeof v === "boolean" ? v : undefined),
    "O lembrete precisa ser verdadeiro ou falso.",
  ],
};

/** Lê só os campos enviados. Devolve o texto do primeiro problema, se houver. */
export function lerCampos<Campos>(
  leitores: Leitores<Campos>,
  corpo: Record<string, unknown>,
): { campos: Partial<Campos> } | { problema: string } {
  const campos: Partial<Campos> = {};
  for (const nome of Object.keys(leitores) as (keyof Campos & string)[]) {
    if (corpo[nome] === undefined) continue;
    const [ler, problema] = leitores[nome];
    const valor = ler(corpo[nome]);
    if (valor === undefined) return { problema };
    campos[nome] = valor;
  }
  return { campos };
}
