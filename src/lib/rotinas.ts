// As regras das rotinas. Toda função filtra pelo usuário recebido.
//
// Mudar uma rotina vale dali em diante, e os blocos são gerados só quando
// alguém abre o dia. Por isso, editar e excluir têm sempre três passos:
// 1. gerar os dias passados que não foram abertos, ainda com os dados antigos;
// 2. fazer a mudança;
// 3. atualizar os blocos que já tinham sido gerados para a frente. Sem isso, um
//    deles poderia terminar com os dados antigos e entrar assim no histórico.

import { and, arrayOverlaps, asc, eq, ne, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos, objetivos, rotinas } from "@/db/schema";
import { COLUNAS_BLOCO, gerarBlocos, travarAgenda, type Transacao } from "@/lib/blocos";
import type { CamposRotina } from "@/lib/campos-rotina";
import { FUSO, horaLocal, instante, periodoLocal } from "@/lib/fuso";

export type Rotina = CamposRotina & { id: string };
export type NovaRotina = Pick<CamposRotina, "titulo" | "diasSemana" | "inicio" | "termino"> &
  Partial<CamposRotina>;
/** Outra rotina que já é A Única Coisa em algum dos dias pedidos. */
export type ConflitoUnica = { id: string; titulo: string; dias: number[] };
export type UnicaOcupada = {
  situacao: "unica_ocupada";
  conflitos: ConflitoUnica[];
  /** Falso se os conflitos são com coisas diferentes: juntar misturaria as duas. */
  podeJuntar: boolean;
};
export type AjusteDeHoje = Partial<
  Pick<CamposRotina, "titulo" | "descricao" | "inicio" | "termino">
>;

type Opcoes = {
  /** A pessoa já confirmou a troca de A Única Coisa. */
  trocarUnicaCoisa?: boolean;
  /** A pessoa disse que é a mesma coisa, em outro horário. Vale antes da troca. */
  juntarUnicaCoisa?: boolean;
  /** Só para os testes. Sem ele, vale o relógio do banco. */
  agora?: Date;
};

type Recusa =
  | { situacao: "nao_encontrada" }
  | { situacao: "sem_duracao" }
  | { situacao: "unica_fora_dos_dias" }
  | { situacao: "objetivo_desconhecido" }
  | UnicaOcupada;

const COLUNAS = {
  id: rotinas.id,
  titulo: rotinas.titulo,
  descricao: rotinas.descricao,
  diasSemana: rotinas.diasSemana,
  diasUnicaCoisa: rotinas.diasUnicaCoisa,
  // O banco devolve os segundos, que o app não usa.
  inicio: sql<string>`to_char(${rotinas.inicio}, 'HH24:MI')`,
  termino: sql<string>`to_char(${rotinas.termino}, 'HH24:MI')`,
  lembrete: rotinas.lembrete,
  objetivoId: rotinas.objetivoId,
};

const daPessoa = (usuarioId: string, id: string) =>
  and(eq(rotinas.usuarioId, usuarioId), eq(rotinas.id, id));

export function listarRotinas(db: Pick<Banco, "select">, usuarioId: string): Promise<Rotina[]> {
  return db
    .select(COLUNAS)
    .from(rotinas)
    .where(eq(rotinas.usuarioId, usuarioId))
    .orderBy(asc(rotinas.inicio), asc(rotinas.titulo), asc(rotinas.id));
}

export async function verRotina(
  db: Pick<Banco, "select">,
  usuarioId: string,
  id: string,
): Promise<Rotina | null> {
  const [rotina] = await db.select(COLUNAS).from(rotinas).where(daPessoa(usuarioId, id));
  return rotina ?? null;
}

export async function criarRotina(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  dados: NovaRotina,
  { trocarUnicaCoisa, juntarUnicaCoisa, agora }: Opcoes = {},
): Promise<{ situacao: "criada"; rotina: Rotina } | Recusa> {
  const recusa = conferir({ ...dados, diasUnicaCoisa: dados.diasUnicaCoisa ?? [] });
  if (recusa) return recusa;

  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    if (!(await objetivoExiste(tx, usuarioId, dados.objetivoId))) {
      return { situacao: "objetivo_desconhecido" };
    }
    const { conflitos, grupo } = await unicasNosDias(tx, usuarioId, dados.diasUnicaCoisa ?? []);
    const unicaGrupo = juntarUnicaCoisa ? grupo : undefined;
    if (conflitos.length && !unicaGrupo && !trocarUnicaCoisa) {
      return { situacao: "unica_ocupada", conflitos, podeJuntar: !!grupo };
    }

    // Sem troca, nenhuma rotina que já existe muda.
    if (conflitos.length && !unicaGrupo) {
      await gerarPassado(tx, usuarioId, agora);
      await liberarDias(tx, usuarioId, conflitos, agora);
    }
    const [rotina] = await tx
      .insert(rotinas)
      .values({ ...dados, usuarioId, unicaGrupo, valeDesde: instante(agora) })
      .returning(COLUNAS);
    await atualizarGerados(tx, usuarioId, agora);
    return { situacao: "criada", rotina };
  });
}

/** "De hoje em diante": muda a rotina, e não o que já terminou. */
export async function editarRotina(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  id: string,
  mudancas: Partial<CamposRotina>,
  { trocarUnicaCoisa, juntarUnicaCoisa, agora }: Opcoes = {},
): Promise<{ situacao: "editada"; rotina: Rotina } | Recusa> {
  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    const atual = await verRotina(tx, usuarioId, id);
    if (!atual) return { situacao: "nao_encontrada" };
    if (!(await objetivoExiste(tx, usuarioId, mudancas.objetivoId))) {
      return { situacao: "objetivo_desconhecido" };
    }

    const nova = { ...atual, ...mudancas };
    // Tirar um dia da rotina tira também A Única Coisa daquele dia.
    if (!mudancas.diasUnicaCoisa) {
      nova.diasUnicaCoisa = atual.diasUnicaCoisa.filter((d) => nova.diasSemana.includes(d));
    }
    const recusa = conferir(nova);
    if (recusa) return recusa;

    const [{ grupoAtual }] = await tx
      .select({ grupoAtual: rotinas.unicaGrupo })
      .from(rotinas)
      .where(daPessoa(usuarioId, id));
    const { conflitos, grupo } = await unicasNosDias(
      tx,
      usuarioId,
      nova.diasUnicaCoisa,
      grupoAtual,
    );
    const juntarCom = juntarUnicaCoisa ? grupo : undefined;
    if (conflitos.length && !juntarCom && !trocarUnicaCoisa) {
      return { situacao: "unica_ocupada", conflitos, podeJuntar: !!grupo };
    }

    await gerarPassado(tx, usuarioId, agora);
    if (juntarCom) {
      // O grupo inteiro vai junto: se só esta mudasse, ela passaria a conflitar
      // com as que já eram a mesma coisa.
      await tx
        .update(rotinas)
        .set({ unicaGrupo: juntarCom })
        .where(and(eq(rotinas.usuarioId, usuarioId), eq(rotinas.unicaGrupo, grupoAtual)));
    } else {
      await liberarDias(tx, usuarioId, conflitos, agora);
    }
    // Desligar A Única Coisa desfaz a ligação. Se for ligada de novo, o app pergunta.
    const desligou = atual.diasUnicaCoisa.length > 0 && !nova.diasUnicaCoisa.length;
    const [rotina] = await tx
      .update(rotinas)
      .set({
        ...mudancas,
        diasUnicaCoisa: nova.diasUnicaCoisa,
        ...(desligou && { unicaGrupo: sql`gen_random_uuid()` }),
        valeDesde: instante(agora),
      })
      .where(daPessoa(usuarioId, id))
      .returning(COLUNAS);
    await atualizarGerados(tx, usuarioId, agora);
    return { situacao: "editada", rotina };
  });
}

/** "Só hoje": muda o bloco de hoje, e a rotina continua como está. */
export async function ajustarHoje(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  id: string,
  mudancas: AjusteDeHoje,
  { agora }: Pick<Opcoes, "agora"> = {},
) {
  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    if (!(await verRotina(tx, usuarioId, id))) return { situacao: "nao_encontrada" as const };

    const { hoje } = await datas(tx, usuarioId, agora);
    await gerarBlocos(tx, usuarioId, { de: hoje, agora });

    const doBloco = and(
      eq(blocos.usuarioId, usuarioId),
      eq(blocos.rotinaId, id),
      eq(blocos.dia, hoje),
    );
    const [atual] = await tx
      .select({
        inicio: horaLocal(blocos.inicio),
        termino: horaLocal(blocos.termino),
        terminou: sql<boolean>`${blocos.termino} <= ${instante(agora)} or ${blocos.resultado} is not null`,
      })
      .from(blocos)
      .where(doBloco);
    if (!atual) return { situacao: "sem_bloco_hoje" as const };
    if (atual.terminou) return { situacao: "bloco_terminado" as const };

    const { titulo, descricao, inicio = atual.inicio, termino = atual.termino } = mudancas;
    if (inicio === termino) return { situacao: "sem_duracao" as const };
    const [bloco] = await tx
      .update(blocos)
      .set({
        titulo,
        descricao,
        ...periodoLocal(hoje, inicio, termino),
        ajustado: true,
        // Escolher outro horário encerra a mudança feita por um conflito.
        ...((mudancas.inicio || mudancas.termino) && { movidoDe: null }),
      })
      .where(doBloco)
      .returning(COLUNAS_BLOCO);
    return { situacao: "ajustado" as const, bloco };
  });
}

/** Exclui a rotina e o que ainda não terminou. O histórico fica. Diz se ela existia. */
export async function excluirRotina(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  id: string,
  { agora }: Pick<Opcoes, "agora"> = {},
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    if (!(await verRotina(tx, usuarioId, id))) return false;
    await gerarPassado(tx, usuarioId, agora);
    await tx.delete(rotinas).where(daPessoa(usuarioId, id));
    await atualizarGerados(tx, usuarioId, agora);
    return true;
  });
}

function conferir(
  r: Pick<CamposRotina, "inicio" | "termino" | "diasSemana" | "diasUnicaCoisa">,
): Recusa | null {
  if (r.inicio === r.termino) return { situacao: "sem_duracao" };
  if (r.diasUnicaCoisa.some((d) => !r.diasSemana.includes(d))) {
    return { situacao: "unica_fora_dos_dias" };
  }
  return null;
}

/** Sem objetivo, não há o que conferir. */
async function objetivoExiste(tx: Transacao, usuarioId: string, id?: string | null) {
  if (!id) return true;
  const achados = await tx
    .select({ id: objetivos.id })
    .from(objetivos)
    .where(and(eq(objetivos.usuarioId, usuarioId), eq(objetivos.id, id)))
    // Ele não pode ser excluído antes de a rotina ser gravada.
    .for("key share");
  return achados.length > 0;
}

/**
 * As rotinas de outros grupos que já são a única em algum dos dias. O `grupo` só
 * vem se todas forem a mesma coisa.
 */
async function unicasNosDias(
  tx: Transacao,
  usuarioId: string,
  dias: number[],
  menosGrupo?: string,
): Promise<{ conflitos: ConflitoUnica[]; grupo?: string }> {
  if (!dias.length) return { conflitos: [] };
  const outras = await tx
    .select({
      id: rotinas.id,
      titulo: rotinas.titulo,
      dias: rotinas.diasUnicaCoisa,
      grupo: rotinas.unicaGrupo,
    })
    .from(rotinas)
    .where(
      and(
        eq(rotinas.usuarioId, usuarioId),
        arrayOverlaps(rotinas.diasUnicaCoisa, dias),
        menosGrupo ? ne(rotinas.unicaGrupo, menosGrupo) : undefined,
      ),
    )
    .orderBy(asc(rotinas.inicio), asc(rotinas.id));
  const grupos = new Set(outras.map((o) => o.grupo));
  return {
    conflitos: outras.map((o) => ({
      id: o.id,
      titulo: o.titulo,
      dias: o.dias.filter((d) => dias.includes(d)),
    })),
    grupo: grupos.size === 1 ? outras[0].grupo : undefined,
  };
}

/** As outras deixam de ser A Única Coisa, só nos dias em que coincidem. */
async function liberarDias(
  tx: Transacao,
  usuarioId: string,
  conflitos: ConflitoUnica[],
  agora?: Date,
) {
  for (const { id, dias } of conflitos) {
    const outra = await verRotina(tx, usuarioId, id);
    if (!outra) continue;
    await tx
      .update(rotinas)
      .set({
        diasUnicaCoisa: outra.diasUnicaCoisa.filter((d) => !dias.includes(d)),
        valeDesde: instante(agora),
      })
      .where(daPessoa(usuarioId, id));
  }
}

/** Os dias que interessam a uma mudança, no fuso do usuário. */
async function datas(tx: Transacao, usuarioId: string, agora?: Date) {
  const { rows } = await tx.execute<{
    primeiro: string;
    ontem: string;
    hoje: string;
    ultimo: string;
  }>(sql`
    select
      hoje::text as hoje,
      (hoje - 1)::text as ontem,
      -- Um dia antes, porque a rotina pode ter começado a valer no meio de um
      -- bloco que passa da meia-noite.
      coalesce(
        (select min(vale_desde at time zone ${FUSO})::date - 1
          from ${rotinas} where usuario_id = ${usuarioId}),
        hoje
      )::text as primeiro,
      greatest(hoje, (select max(dia) from ${blocos} where usuario_id = ${usuarioId}))::text
        as ultimo
    from (select (${instante(agora)} at time zone ${FUSO})::date as hoje) d
  `);
  return rows[0];
}

async function gerarPassado(tx: Transacao, usuarioId: string, agora?: Date) {
  const { primeiro, hoje } = await datas(tx, usuarioId, agora);
  await gerarBlocos(tx, usuarioId, { de: primeiro, ate: hoje, agora });
}

/** Desde ontem, porque um bloco de ontem pode ainda não ter terminado. */
async function atualizarGerados(tx: Transacao, usuarioId: string, agora?: Date) {
  const { ontem, ultimo } = await datas(tx, usuarioId, agora);
  await gerarBlocos(tx, usuarioId, { de: ontem, ate: ultimo, agora });
}
