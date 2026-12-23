// Gera os blocos dos dias pedidos, a partir das rotinas e dos compromissos.
//
// Pode rodar quantas vezes for preciso, porque não repete nada:
// - bloco que falta é criado;
// - bloco que ainda não terminou acompanha a origem: muda ou sai junto com ela,
//   a não ser que tenha sido ajustado só naquele dia;
// - bloco que já terminou, ou que já tem resultado, nunca muda.
//
// As contas de fuso ficam no PostgreSQL, que já tem os dados de cada um.

import { sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos, compromissos, rotinas } from "@/db/schema";
import { FUSO, instante as instanteDe } from "@/lib/fuso";

/** A transação aberta por db.transaction(). */
export type Transacao = Parameters<Parameters<Banco["transaction"]>[0]>[0];

/**
 * Faz as mudanças na agenda de um usuário esperarem umas pelas outras, até o
 * fim da transação. Quem já tem a trava pode pedir de novo.
 */
export const travarAgenda = (tx: Transacao, usuarioId: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${usuarioId}, 0))`);

/** O que a API mostra de um bloco. */
export const COLUNAS_BLOCO = {
  id: blocos.id,
  tipo: blocos.tipo,
  rotinaId: blocos.rotinaId,
  compromissoId: blocos.compromissoId,
  dia: blocos.dia,
  inicio: blocos.inicio,
  termino: blocos.termino,
  titulo: blocos.titulo,
  descricao: blocos.descricao,
  local: blocos.local,
  pessoas: blocos.pessoas,
  unicaCoisa: blocos.unicaCoisa,
  ajustado: blocos.ajustado,
  movidoDe: blocos.movidoDe,
  dispensado: blocos.dispensado,
  resultado: blocos.resultado,
  motivo: blocos.motivo,
  motivoTexto: blocos.motivoTexto,
  acao: blocos.acao,
  perguntarEm: blocos.perguntarEm,
  avaliacao: blocos.avaliacao,
};

type Periodo = {
  /** Primeiro dia, como "2026-12-22", no fuso do usuário. */
  de: string;
  /** Último dia, incluído. Sem ele, gera só o primeiro. */
  ate?: string;
  /** Só para os testes. Sem ele, vale o relógio do banco. */
  agora?: Date;
};

/**
 * Para criar, editar ou excluir uma rotina, use src/lib/rotinas.ts, que cuida
 * dos dias passados que ainda não foram abertos e dos futuros já gerados.
 */
export async function gerarBlocos(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  { de, ate = de, agora }: Periodo,
) {
  const instante = instanteDe(agora);
  // O que ainda pode mudar.
  const aberto = sql`(b.termino > ${instante} and b.resultado is null)`;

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
    await travarAgenda(tx, usuarioId);

    // Tira o que ainda não terminou e perdeu a origem, ou não combina mais com ela.
    await tx.execute(sql`
      delete from ${blocos} b
      where b.usuario_id = ${usuarioId}
        and b.dia between ${de}::date and ${ate}::date
        and ${aberto}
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

    // O ajuste de um dia não mexe em A Única Coisa: ela sempre acompanha a rotina.
    // Aqui ela sai do bloco ajustado, se a rotina não for mais a única nesse dia.
    await tx.execute(sql`
      update ${blocos} b set unica_coisa = false
      where b.usuario_id = ${usuarioId}
        and b.dia between ${de}::date and ${ate}::date
        and ${aberto}
        and b.ajustado and b.unica_coisa
        and not exists (
          select 1 from ${daRotina} o where o.id = b.rotina_id and o.dia = b.dia and o.unica_coisa
        )
    `);

    // Se A Única Coisa do dia já terminou ou tem resultado, ela não muda mais: uma troca feita
    // depois disso só vale a partir do próximo dia. Não atrapalha as rotinas do mesmo grupo, nem
    // o bloco que já era a única: ele continua, mesmo que a outra rotina tenha sido excluída.
    await tx.execute(sql`
      insert into ${blocos} as b
        (usuario_id, tipo, rotina_id, dia, inicio, termino, titulo, descricao, unica_coisa)
      select usuario_id, 'rotina', id, dia, inicio_em, termino_em, titulo, descricao,
        unica_coisa and (
          exists (
            select 1 from ${blocos} p
            where p.rotina_id = o.id and p.dia = o.dia and p.unica_coisa
          )
          or not exists (
            select 1 from ${blocos} p
            left join ${rotinas} dela on dela.id = p.rotina_id
            where p.usuario_id = o.usuario_id and p.dia = o.dia
              and p.unica_coisa and (p.termino <= ${instante} or p.resultado is not null)
              and dela.unica_grupo is distinct from o.unica_grupo
          )
        )
      from ${daRotina} o
      on conflict (rotina_id, dia) do update set
        inicio = case when b.ajustado or b.movido_de is not null
          then b.inicio else excluded.inicio end,
        termino = case when b.ajustado or b.movido_de is not null
          then b.termino else excluded.termino end,
        titulo = case when b.ajustado then b.titulo else excluded.titulo end,
        descricao = case when b.ajustado then b.descricao else excluded.descricao end,
        unica_coisa = excluded.unica_coisa
      where ${aberto}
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
      where not b.ajustado and ${aberto}
    `);
  });
}
