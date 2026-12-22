// A agenda de um dia ou de uma semana, com os blocos gerados na hora.

import { and, asc, between, eq, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos } from "@/db/schema";
import { COLUNAS_BLOCO, gerarBlocos } from "@/lib/blocos";
import { FUSO, instante } from "@/lib/fuso";

type Pedido = {
  /** Como "2026-12-22". Sem ele, vale hoje. */
  dia?: string;
  /** Mostra a semana em que o dia cai, de segunda a domingo. */
  semana?: boolean;
  /** Só para os testes. Sem ele, vale o relógio do banco. */
  agora?: Date;
};

const somarDias = (dia: string, quantos: number) => {
  const data = new Date(`${dia}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + quantos);
  return data.toISOString().slice(0, 10);
};

export async function verAgenda(
  db: Pick<Banco, "execute" | "select" | "transaction">,
  usuarioId: string,
  { dia, semana = false, agora }: Pedido = {},
) {
  const { rows } = await db.execute<{ hoje: string; de: string; distante: boolean }>(sql`
    select
      hoje::text as hoje,
      -- No PostgreSQL, a semana começa na segunda.
      (case when ${semana}::boolean then date_trunc('week', pedido)::date else pedido end)::text
        as de,
      pedido > hoje + interval '1 year' as distante
    from (select (${instante(agora)} at time zone ${FUSO})::date as hoje) h
    cross join lateral (select coalesce(${dia ?? null}::date, hoje) as pedido) p
  `);
  const [{ hoje, de, distante }] = rows;
  // Os blocos abertos são atualizados a cada mudança numa rotina, até o último
  // dia gerado. O limite impede que um dia muito distante deixe isso lento.
  if (distante) return { situacao: "distante" as const };

  const ate = semana ? somarDias(de, 6) : de;
  await gerarBlocos(db, usuarioId, { de, ate, agora });
  const lista = await db
    .select(COLUNAS_BLOCO)
    .from(blocos)
    .where(and(eq(blocos.usuarioId, usuarioId), between(blocos.dia, de, ate)))
    .orderBy(asc(blocos.inicio), asc(blocos.termino), asc(blocos.id));

  const dias = Array.from({ length: semana ? 7 : 1 }, (_, i) => {
    const doDia = lista.filter((b) => b.dia === somarDias(de, i));
    return {
      dia: somarDias(de, i),
      unicaCoisaId: doDia.find((b) => b.unicaCoisa)?.id ?? null,
      blocos: doDia,
    };
  });

  // Em minutos. A Única Coisa é uma rotina, mas conta à parte.
  const totais = { unicaCoisa: 0, rotina: 0, compromisso: 0 };
  for (const b of lista) {
    totais[b.unicaCoisa ? "unicaCoisa" : b.tipo] +=
      (b.termino.getTime() - b.inicio.getTime()) / 60_000;
  }
  return { situacao: "ok" as const, agenda: { hoje, de, ate, dias, totais } };
}
