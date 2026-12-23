// As regras do objetivo maior. Toda função filtra pelo usuário recebido.
//
// Só um objetivo fica ativo: definir outro manda o atual para o histórico. Os
// passos formam uma fila, e o atual é o primeiro que não terminou. Ele não fica
// guardado em lugar nenhum: por isso, o próximo abre sozinho.

import { and, asc, desc, eq, isNull, notInArray, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { objetivos, passos, usuarios } from "@/db/schema";
import type { Transacao } from "@/lib/blocos";
import { quantidadeDoTitulo, type CamposObjetivo } from "@/lib/campos-objetivo";
import { FUSO, instante } from "@/lib/fuso";

export type Passo = {
  id: string;
  titulo: string;
  quantidade: number;
  feitos: number;
  situacao: "concluido" | "atual" | "fechado";
};
export type Objetivo = {
  id: string;
  titulo: string;
  prazo: string;
  /** Quando deu lugar a outro. Vazio no objetivo ativo. */
  encerradoEm: Date | null;
  passos: Passo[];
};

/** Só para os testes. Sem ele, vale o relógio do banco. */
type Opcoes = { agora?: Date };

/** O ativo e os anteriores, do mais recente para o mais antigo. */
export async function listarObjetivos(
  db: Pick<Banco, "select">,
  usuarioId: string,
): Promise<{ atual: Objetivo | null; anteriores: Objetivo[] }> {
  const todos = await carregar(db, usuarioId);
  return {
    atual: todos.find((o) => !o.encerradoEm) ?? null,
    anteriores: todos.filter((o) => o.encerradoEm),
  };
}

/** Define o objetivo maior. O que estava ativo vai para o histórico. */
export async function definirObjetivo(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  dados: CamposObjetivo,
  { agora }: Opcoes = {},
) {
  return db.transaction(async (tx) => {
    await travarObjetivos(tx, usuarioId);
    if (dados.prazo < (await mesAtual(tx, agora))) return { situacao: "prazo_passado" as const };
    // Um id aqui seria de um passo de outro objetivo.
    if (dados.passos.some((p) => p.id)) return { situacao: "passo_desconhecido" as const };

    await tx
      .update(objetivos)
      .set({ encerradoEm: instante(agora) })
      .where(and(eq(objetivos.usuarioId, usuarioId), isNull(objetivos.encerradoEm)));
    const [{ id }] = await tx
      .insert(objetivos)
      .values({ usuarioId, titulo: dados.titulo, prazo: `${dados.prazo}-01` })
      .returning({ id: objetivos.id });
    await tx.insert(passos).values(
      dados.passos.map((p, ordem) => ({
        usuarioId,
        objetivoId: id,
        ordem,
        titulo: p.titulo,
        quantidade: p.quantidade ?? quantidadeDoTitulo(p.titulo) ?? 1,
      })),
    );
    const [objetivo] = await carregar(tx, usuarioId, id);
    return { situacao: "definido" as const, objetivo };
  });
}

/**
 * Muda o objetivo ativo. Os passos, quando enviados, são a lista inteira na nova
 * ordem: o que faltar é excluído. Os concluídos ficam, no começo da fila, e só o
 * texto deles muda.
 */
export async function editarObjetivo(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  id: string,
  mudancas: Partial<CamposObjetivo>,
  { agora }: Opcoes = {},
) {
  return db.transaction(async (tx) => {
    await travarObjetivos(tx, usuarioId);
    const [atual] = await carregar(tx, usuarioId, id);
    if (!atual) return { situacao: "nao_encontrado" as const };
    if (atual.encerradoEm) return { situacao: "objetivo_encerrado" as const };

    const { titulo, prazo } = mudancas;
    // Um prazo que já venceu pode ficar como está, enquanto o resto é editado.
    if (prazo && prazo !== atual.prazo && prazo < (await mesAtual(tx, agora))) {
      return { situacao: "prazo_passado" as const };
    }

    if (mudancas.passos) {
      const recusa = await trocarPassos(tx, usuarioId, atual, mudancas.passos);
      if (recusa) return recusa;
    }
    if (titulo || prazo) {
      await tx
        .update(objetivos)
        .set({ titulo, prazo: prazo && `${prazo}-01` })
        .where(and(eq(objetivos.usuarioId, usuarioId), eq(objetivos.id, id)));
    }
    const [objetivo] = await carregar(tx, usuarioId, id);
    return { situacao: "editado" as const, objetivo };
  });
}

/**
 * Diz quantas vezes o passo já foi feito. É o total, e não "mais um", para que um
 * pedido repetido não conte duas vezes. Ao completar, `abriu` traz o próximo.
 */
export async function registrarProgresso(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  passoId: string,
  feitos: number,
  { agora }: Opcoes = {},
) {
  return db.transaction(async (tx) => {
    await travarObjetivos(tx, usuarioId);
    const objetivo = (await carregar(tx, usuarioId)).find((o) =>
      o.passos.some((p) => p.id === passoId),
    );
    if (!objetivo) return { situacao: "nao_encontrado" as const };
    if (objetivo.encerradoEm) return { situacao: "objetivo_encerrado" as const };

    const lugar = objetivo.passos.findIndex((p) => p.id === passoId);
    const passo = objetivo.passos[lugar];
    const proximo = objetivo.passos.at(lugar + 1);
    if (passo.situacao === "fechado") return { situacao: "passo_fechado" as const };
    // Um toque a mais pode ser corrigido, até o passo seguinte começar.
    if (passo.situacao === "concluido" && proximo && (proximo.feitos || proximo.situacao !== "atual")) {
      return { situacao: "passo_concluido" as const };
    }
    if (feitos > passo.quantidade) {
      return { situacao: "acima_da_quantidade" as const, quantidade: passo.quantidade };
    }

    const completou = feitos === passo.quantidade;
    if (feitos !== passo.feitos) {
      await tx
        .update(passos)
        .set({ feitos, concluidoEm: completou ? instante(agora) : null })
        .where(and(eq(passos.usuarioId, usuarioId), eq(passos.id, passoId)));
    }
    const [novo] = await carregar(tx, usuarioId, objetivo.id);
    return {
      situacao: "registrado" as const,
      objetivo: novo,
      abriu: (completou && novo.passos.at(lugar + 1)) || null,
    };
  });
}

async function trocarPassos(
  tx: Transacao,
  usuarioId: string,
  { id: objetivoId, passos: antes }: Objetivo,
  novos: CamposObjetivo["passos"],
) {
  const ids = novos.flatMap((p) => p.id ?? []);
  if (new Set(ids).size !== ids.length || ids.some((id) => !antes.some((p) => p.id === id))) {
    return { situacao: "passo_desconhecido" as const };
  }
  const concluidos = antes.filter((p) => p.situacao === "concluido");
  if (concluidos.some((p, lugar) => novos.at(lugar)?.id !== p.id)) {
    return { situacao: "concluidos_mudaram" as const };
  }

  const prontos = novos.map((novo, ordem) => {
    const antigo = antes.find((p) => p.id === novo.id);
    const doTitulo = novo.titulo === antigo?.titulo ? undefined : quantidadeDoTitulo(novo.titulo);
    const quantidade =
      antigo?.situacao === "concluido"
        ? antigo.quantidade
        : (novo.quantidade ?? doTitulo ?? antigo?.quantidade ?? 1);
    return { antigo, ordem, titulo: novo.titulo, quantidade };
  });
  // Baixar a quantidade até o que já foi feito concluiria o passo sem querer.
  const curto = prontos.find(
    ({ antigo, quantidade }) =>
      antigo && antigo.situacao !== "concluido" && quantidade <= antigo.feitos,
  );
  if (curto) return { situacao: "quantidade_ja_feita" as const, feitos: curto.antigo!.feitos };

  await tx
    .delete(passos)
    .where(
      and(
        eq(passos.usuarioId, usuarioId),
        eq(passos.objetivoId, objetivoId),
        ids.length ? notInArray(passos.id, ids) : undefined,
      ),
    );
  for (const { antigo, ...dados } of prontos) {
    if (antigo) {
      await tx
        .update(passos)
        .set(dados)
        .where(and(eq(passos.usuarioId, usuarioId), eq(passos.id, antigo.id)));
    } else {
      await tx.insert(passos).values({ ...dados, usuarioId, objetivoId });
    }
  }
  return null;
}

async function carregar(
  db: Pick<Banco, "select">,
  usuarioId: string,
  id?: string,
): Promise<Objetivo[]> {
  const linhas = await db
    .select({
      id: objetivos.id,
      titulo: objetivos.titulo,
      prazo: sql<string>`to_char(${objetivos.prazo}, 'YYYY-MM')`,
      encerradoEm: objetivos.encerradoEm,
      passo: {
        id: passos.id,
        titulo: passos.titulo,
        quantidade: passos.quantidade,
        feitos: passos.feitos,
      },
    })
    .from(objetivos)
    .innerJoin(passos, eq(passos.objetivoId, objetivos.id))
    .where(and(eq(objetivos.usuarioId, usuarioId), id ? eq(objetivos.id, id) : undefined))
    .orderBy(desc(objetivos.encerradoEm), asc(objetivos.id), asc(passos.ordem));

  const porId = new Map<string, Objetivo>();
  for (const { passo, ...dados } of linhas) {
    const objetivo = porId.get(dados.id) ?? { ...dados, passos: [] };
    porId.set(dados.id, objetivo);
    const anterior = objetivo.passos.at(-1);
    objetivo.passos.push({
      ...passo,
      situacao:
        passo.feitos === passo.quantidade
          ? "concluido"
          : !anterior || anterior.situacao === "concluido"
            ? "atual"
            : "fechado",
    });
  }
  return [...porId.values()];
}

/** Duas abas podem mudar ao mesmo tempo: uma espera a outra. */
const travarObjetivos = (tx: Transacao, usuarioId: string) =>
  tx
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    // Não segura quem só grava um bloco ou uma rotina deste usuário.
    .for("no key update");

async function mesAtual(tx: Transacao, agora?: Date) {
  const { rows } = await tx.execute<{ mes: string }>(
    sql`select to_char(${instante(agora)} at time zone ${FUSO}, 'YYYY-MM') as mes`,
  );
  return rows[0].mes;
}
