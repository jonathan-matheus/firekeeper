// As contas de data e hora ficam no PostgreSQL, que já tem os dados dos fusos.

import { sql, type SQLWrapper } from "drizzle-orm";

import { FUSO } from "@/lib/horario";

export { FUSO };

/** O momento em que são `hora` naquele dia, no fuso do usuário. */
export const momentoLocal = (dia: string | SQLWrapper, hora: string, diasDepois = 0) =>
  sql<Date>`(${dia}::date + ${diasDepois}::int + ${hora}::time) at time zone ${FUSO}`;

/**
 * O início e o término de algo que começa no dia pedido. Término menor que o
 * início é no dia seguinte.
 */
export const periodoLocal = (dia: string, inicio: string, termino: string) => ({
  inicio: momentoLocal(dia, inicio),
  termino: momentoLocal(dia, termino, termino < inicio ? 1 : 0),
});

/** A hora de um momento guardado, como "07:30". */
export const horaLocal = (coluna: SQLWrapper) =>
  sql<string>`to_char(${coluna} at time zone ${FUSO}, 'HH24:MI')`;

/** O dia de um momento guardado, como "2026-12-22". */
export const diaLocal = (coluna: SQLWrapper) =>
  sql<string>`to_char(${coluna} at time zone ${FUSO}, 'YYYY-MM-DD')`;

/** Um momento em milissegundos, como o getTime() do JavaScript. */
export const emMilissegundos = (momento: SQLWrapper) =>
  sql<number>`(extract(epoch from ${momento}) * 1000)::float8`;

/** O momento atual pelo relógio do banco, ou o que o teste pedir. */
export const instante = (agora?: Date) =>
  agora ? sql`${agora.toISOString()}::timestamptz` : sql`now()`;
