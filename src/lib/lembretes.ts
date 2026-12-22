// Os lembretes por e-mail. Quem chama é o relógio (src/lib/relogio.ts), uma vez
// por minuto.
//
// Para não repetir, o bloco guarda o início que já foi lembrado, e ele é marcado
// antes do envio. Se o horário mudar, o novo início ganha outro lembrete.

import { and, eq, exists, gt, isNull, or, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos, compromissos, rotinas, usuarios } from "@/db/schema";
import { gerarBlocos } from "@/lib/blocos";
import { resumirFalha, type Enviar } from "@/lib/email";
import { FUSO, instante } from "@/lib/fuso";
import { ANTECEDENCIA_MIN, escreverLembrete } from "@/lib/textos-lembrete";

type Opcoes = {
  enderecoDoApp?: string;
  /** Só para os testes. Sem ele, vale o relógio do banco. */
  agora?: Date;
};

const MAIOR_ANTECEDENCIA = Math.max(...Object.values(ANTECEDENCIA_MIN));
const daquiA = (minutos: number, agora?: Date) =>
  sql`(${instante(agora)} + ${minutos}::int * interval '1 minute')`;

/** Envia o que está na hora. Devolve quantos saíram e quantos falharam. */
export async function enviarLembretes(
  db: Pick<Banco, "execute" | "select" | "transaction" | "update">,
  enviar: Enviar,
  { enderecoDoApp, agora }: Opcoes = {},
) {
  await gerarOsProximos(db, agora);

  const vence = (tipo: keyof typeof ANTECEDENCIA_MIN) =>
    sql`(${blocos.tipo} = ${tipo} and ${blocos.inicio} <= ${daquiA(ANTECEDENCIA_MIN[tipo], agora)})`;
  // A chave fica na origem: um bloco cuja rotina foi excluída não lembra nada.
  const comLembrete = or(
    exists(
      db
        .select({ um: sql`1` })
        .from(rotinas)
        .where(and(eq(rotinas.id, blocos.rotinaId), rotinas.lembrete)),
    ),
    exists(
      db
        .select({ um: sql`1` })
        .from(compromissos)
        .where(and(eq(compromissos.id, blocos.compromissoId), compromissos.lembrete)),
    ),
  );
  // Marcar e escolher num comando só: dois processos nunca pegam o mesmo bloco.
  const naHora = await db
    .update(blocos)
    .set({ lembreteDe: sql`${blocos.inicio}` })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.id, blocos.usuarioId),
        // Se o servidor ficou parado, o que já começou não é mais lembrado.
        gt(blocos.inicio, instante(agora)),
        or(vence("rotina"), vence("compromisso")),
        sql`${blocos.lembreteDe} is distinct from ${blocos.inicio}`,
        eq(blocos.dispensado, false),
        isNull(blocos.resultado),
        comLembrete,
      ),
    )
    .returning({
      email: usuarios.email,
      id: blocos.id,
      tipo: blocos.tipo,
      dia: blocos.dia,
      inicio: blocos.inicio,
      termino: blocos.termino,
      titulo: blocos.titulo,
      descricao: blocos.descricao,
      local: blocos.local,
      pessoas: blocos.pessoas,
      unicaCoisa: blocos.unicaCoisa,
    });

  const saiu = await Promise.all(
    naHora.map(async ({ email, ...bloco }) => {
      try {
        await enviar({ para: email, ...escreverLembrete(bloco, enderecoDoApp) });
        return true;
      } catch (erro) {
        console.error(`Lembrete do bloco ${bloco.id} não saiu: ${resumirFalha(erro)}`);
        // Volta para a fila: tenta de novo no próximo minuto, até o bloco começar.
        await db.update(blocos).set({ lembreteDe: null }).where(eq(blocos.id, bloco.id));
        return false;
      }
    }),
  );
  const enviados = saiu.filter(Boolean).length;
  return { enviados, falhas: saiu.length - enviados };
}

/**
 * Os blocos só nascem quando alguém abre o dia, e o lembrete precisa sair mesmo
 * com o app fechado. Gera só para quem tem algo começando, para não reescrever a
 * agenda de todos a cada minuto.
 */
async function gerarOsProximos(db: Pick<Banco, "execute" | "transaction">, agora?: Date) {
  const de = instante(agora);
  const ate = daquiA(MAIOR_ANTECEDENCIA, agora);
  const { rows } = await db.execute<{ usuario_id: string; de: string; ate: string }>(sql`
    with p as (
      select (${de} at time zone ${FUSO})::date as de, (${ate} at time zone ${FUSO})::date as ate
    )
    select q.usuario_id, p.de::text as de, p.ate::text as ate
    from p cross join lateral (
      select r.usuario_id
      from ${rotinas} r
      cross join generate_series(p.de::timestamp, p.ate::timestamp, interval '1 day') as d(dia)
      where r.lembrete
        and extract(dow from d.dia)::smallint = any(r.dias_semana)
        and (d.dia + r.inicio) at time zone ${FUSO} > ${de}
        and (d.dia + r.inicio) at time zone ${FUSO} <= ${ate}
      union
      select c.usuario_id
      from ${compromissos} c
      where c.lembrete and c.inicio > ${de} and c.inicio <= ${ate}
    ) q
  `);
  for (const { usuario_id, ...periodo } of rows) {
    await gerarBlocos(db, usuario_id, { ...periodo, agora });
  }
}
