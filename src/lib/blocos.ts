// Gera os blocos dos dias pedidos, a partir das rotinas e dos compromissos.
//
// Pode rodar quantas vezes for preciso, porque não repete nada:
// - bloco que falta é criado;
// - bloco que ainda não terminou acompanha a origem: muda ou sai junto com ela,
//   a não ser que tenha sido ajustado só naquele dia;
// - bloco que já terminou nunca muda.
//
// As contas de fuso ficam no PostgreSQL, que já tem os dados de cada um.

import { sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos, compromissos, rotinas } from "@/db/schema";
import { FUSO } from "@/lib/fuso";

type Periodo = {
  /** Primeiro dia, como "2026-12-22", no fuso do usuário. */
  de: string;
  /** Último dia, incluído. Sem ele, gera só o primeiro. */
  ate?: string;
  /** Só para os testes. Sem ele, vale o relógio do banco. */
  agora?: Date;
};

/**
 * Antes de editar ou excluir uma rotina, gere até hoje os dias que ainda não
 * foram abertos e, na edição, mude também o `valeDesde` para agora. Sem isso,
 * esses dias seriam perdidos ou criados com os dados novos.
 */
export async function gerarBlocos(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  { de, ate = de, agora }: Periodo,
) {
  const instante = agora ? sql`${agora.toISOString()}::timestamptz` : sql`now()`;

  const daRotina = sql`(
    select r.*, d.dia::date as dia, h.inicio_em, h.termino_em,
      extract(dow from d.dia)::smallint = any(r.dias_unica_coisa) as unica_coisa
    from ${rotinas} r
    cross join generate_series(${de}::timestamp, ${ate}::timestamp, interval '1 day') as d(dia)
    cross join lateral (
      select
        (d.dia + r.inicio) at time zone ${FUSO} as inicio_em,
        (d.dia + r.termino
          + case when r.termino < r.inicio then interval '1 day' else interval '0' end
        ) at time zone ${FUSO} as termino_em
    ) h
    where r.usuario_id = ${usuarioId}
      and extract(dow from d.dia)::smallint = any(r.dias_semana)
      and h.termino_em > r.vale_desde
  )`;

  const doCompromisso = sql`(
    select c.*, (c.inicio at time zone ${FUSO})::date as dia
    from ${compromissos} c
    where c.usuario_id = ${usuarioId}
      and c.inicio >= ${de}::timestamp at time zone ${FUSO}
      and c.inicio < (${ate}::timestamp + interval '1 day') at time zone ${FUSO}
  )`;

  await db.transaction(async (tx) => {
    // Duas abas podem gerar ao mesmo tempo: uma espera a outra.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${usuarioId}, 0))`);

    // Tira o que ainda não terminou e perdeu a origem, ou não combina mais com ela.
    await tx.execute(sql`
      delete from ${blocos} b
      where b.usuario_id = ${usuarioId}
        and b.dia between ${de}::date and ${ate}::date
        and b.termino > ${instante}
        and (
          (b.rotina_id is null and b.compromisso_id is null)
          or (
            not b.ajustado
            and not exists (select 1 from ${daRotina} o where o.id = b.rotina_id and o.dia = b.dia)
            and not exists (
              select 1 from ${doCompromisso} o where o.id = b.compromisso_id and o.inicio = b.inicio
            )
          )
        )
    `);

    await tx.execute(sql`
      insert into ${blocos} as b
        (usuario_id, tipo, rotina_id, dia, inicio, termino, titulo, descricao, unica_coisa)
      select usuario_id, 'rotina', id, dia, inicio_em, termino_em, titulo, descricao, unica_coisa
      from ${daRotina} o
      on conflict (rotina_id, dia) do update set
        inicio = excluded.inicio,
        termino = excluded.termino,
        titulo = excluded.titulo,
        descricao = excluded.descricao,
        unica_coisa = excluded.unica_coisa
      where not b.ajustado and b.termino > ${instante}
    `);

    await tx.execute(sql`
      insert into ${blocos} as b
        (usuario_id, tipo, compromisso_id, dia, inicio, termino, titulo, descricao, local, pessoas)
      select usuario_id, 'compromisso', id, dia, inicio, termino, titulo, descricao, local, pessoas
      from ${doCompromisso} o
      on conflict (compromisso_id, inicio) do update set
        termino = excluded.termino,
        titulo = excluded.titulo,
        descricao = excluded.descricao,
        local = excluded.local,
        pessoas = excluded.pessoas
      where not b.ajustado and b.termino > ${instante}
    `);
  });
}
