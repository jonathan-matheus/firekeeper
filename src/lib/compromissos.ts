// As regras dos compromissos. Toda função filtra pelo usuário recebido.
//
// O que já terminou, ou já tem resultado, é histórico. Um compromisso assim só pode ser
// remarcado: o bloco antigo fica como estava, e nasce outro no novo horário.

import { and, eq, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos, compromissos } from "@/db/schema";
import { gerarBlocos, travarAgenda, type Transacao } from "@/lib/blocos";
import type { CamposCompromisso } from "@/lib/campos-compromisso";
import { diaLocal, horaLocal, instante, periodoLocal } from "@/lib/fuso";

export type Compromisso = CamposCompromisso & { id: string };
export type NovoCompromisso = Pick<CamposCompromisso, "titulo" | "dia" | "inicio" | "termino"> &
  Partial<CamposCompromisso>;

/** Só para os testes. Sem ele, vale o relógio do banco. */
type Opcoes = { agora?: Date };

const COLUNAS = {
  id: compromissos.id,
  titulo: compromissos.titulo,
  descricao: compromissos.descricao,
  dia: diaLocal(compromissos.inicio),
  inicio: horaLocal(compromissos.inicio),
  termino: horaLocal(compromissos.termino),
  local: compromissos.local,
  pessoas: compromissos.pessoas,
  lembrete: compromissos.lembrete,
};

const daPessoa = (usuarioId: string, id: string) =>
  and(eq(compromissos.usuarioId, usuarioId), eq(compromissos.id, id));

export async function verCompromisso(
  db: Pick<Banco, "select">,
  usuarioId: string,
  id: string,
): Promise<Compromisso | null> {
  const [compromisso] = await db
    .select(COLUNAS)
    .from(compromissos)
    .where(daPessoa(usuarioId, id));
  return compromisso ?? null;
}

/** O bloco nasce quando alguém abrir o dia. */
export async function criarCompromisso(
  db: Pick<Banco, "insert">,
  usuarioId: string,
  { dia, inicio, termino, ...dados }: NovoCompromisso,
): Promise<{ situacao: "criado"; compromisso: Compromisso } | { situacao: "sem_duracao" }> {
  if (inicio === termino) return { situacao: "sem_duracao" };
  const [compromisso] = await db
    .insert(compromissos)
    .values({ ...dados, usuarioId, ...periodoLocal(dia, inicio, termino) })
    .returning(COLUNAS);
  return { situacao: "criado", compromisso };
}

export async function editarCompromisso(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  id: string,
  mudancas: Partial<CamposCompromisso>,
  { agora }: Opcoes = {},
): Promise<
  | { situacao: "editado"; compromisso: Compromisso }
  | { situacao: "nao_encontrado" | "sem_duracao" | "terminado" }
> {
  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    const atual = await verCompromisso(tx, usuarioId, id);
    if (!atual) return { situacao: "nao_encontrado" };

    const { dia, inicio, termino, ...dados } = { ...atual, ...mudancas };
    if (inicio === termino) return { situacao: "sem_duracao" };
    const novo = periodoLocal(dia, inicio, termino);

    const atualizarDia = await prepararDia(tx, usuarioId, atual, agora);

    // Cada início tem um bloco só: se o dele já terminou ou tem resultado, o
    // horário não volta.
    const [{ terminou, continuaNoPassado, horarioUsado }] = await tx
      .select({
        terminou: sql<boolean>`${compromissos.termino} <= ${instante(agora)}`,
        continuaNoPassado: sql<boolean>`${novo.termino} <= ${instante(agora)}`,
        horarioUsado: sql<boolean>`exists (
          select 1 from ${blocos} b
          where b.usuario_id = ${usuarioId} and b.compromisso_id = ${id}
            and b.inicio = ${novo.inicio}
            and (b.termino <= ${instante(agora)} or b.resultado is not null)
        )`,
      })
      .from(compromissos)
      .where(daPessoa(usuarioId, id));
    if (horarioUsado || (terminou && continuaNoPassado)) return { situacao: "terminado" };

    const [compromisso] = await tx
      .update(compromissos)
      .set({
        titulo: dados.titulo,
        descricao: dados.descricao,
        local: dados.local,
        pessoas: dados.pessoas,
        lembrete: dados.lembrete,
        ...novo,
      })
      .where(daPessoa(usuarioId, id))
      .returning(COLUNAS);
    await atualizarDia();
    return { situacao: "editado", compromisso };
  });
}

/** Exclui o compromisso e o bloco que ainda não terminou. Diz se ele existia. */
export async function excluirCompromisso(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  id: string,
  { agora }: Opcoes = {},
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    const atual = await verCompromisso(tx, usuarioId, id);
    if (!atual) return false;
    const atualizarDia = await prepararDia(tx, usuarioId, atual, agora);
    await tx.delete(compromissos).where(daPessoa(usuarioId, id));
    await atualizarDia();
    return true;
  });
}

/**
 * Antes de uma mudança, guarda no histórico o que já terminou num dia que não
 * foi aberto. Devolve a função que atualiza ou tira o bloco depois da mudança:
 * sem ela, ele poderia terminar com os dados velhos e ficar assim no histórico.
 *
 * Um dia futuro que ninguém abriu continua sem blocos. Gerar um dia distante
 * faria a próxima mudança numa rotina gerar todos os dias até ele.
 */
async function prepararDia(
  tx: Transacao,
  usuarioId: string,
  { id, dia }: Compromisso,
  agora?: Date,
) {
  const [{ precisa }] = await tx
    .select({
      precisa: sql<boolean>`${compromissos.termino} <= ${instante(agora)} or exists (
        select 1 from ${blocos} b
        where b.usuario_id = ${usuarioId} and b.compromisso_id = ${id} and b.dia = ${dia}
      )`,
    })
    .from(compromissos)
    .where(daPessoa(usuarioId, id));
  const gerar = async () => {
    if (precisa) await gerarBlocos(tx, usuarioId, { de: dia, agora });
  };
  await gerar();
  return gerar;
}
