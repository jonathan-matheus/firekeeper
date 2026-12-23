// As regras do objetivo maior. Toda função filtra pelo usuário recebido.
//
// É um só por pessoa: para começar outro, ela exclui o que tem. Os passos formam
// uma fila, e o atual é o primeiro que não terminou. Ele não fica guardado em
// lugar nenhum: por isso, o próximo abre sozinho.

import { and, asc, eq, notInArray, sql } from "drizzle-orm";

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
  passos: Passo[];
};

/** Só para os testes. Sem ele, vale o relógio do banco. */
type Opcoes = { agora?: Date };

export async function verObjetivo(
  db: Pick<Banco, "select">,
  usuarioId: string,
): Promise<Objetivo | null> {
  const linhas = await db
    .select({
      id: objetivos.id,
      titulo: objetivos.titulo,
      prazo: sql<string>`to_char(${objetivos.prazo}, 'YYYY-MM')`,
      passo: {
        id: passos.id,
        titulo: passos.titulo,
        quantidade: passos.quantidade,
        feitos: passos.feitos,
      },
    })
    .from(objetivos)
    .innerJoin(passos, eq(passos.objetivoId, objetivos.id))
    .where(eq(objetivos.usuarioId, usuarioId))
    .orderBy(asc(passos.ordem));
  if (!linhas.length) return null;

  const { id, titulo, prazo } = linhas[0];
  const atual = linhas.findIndex(({ passo }) => passo.feitos < passo.quantidade);
  return {
    id,
    titulo,
    prazo,
    passos: linhas.map(({ passo }, lugar) => ({
      ...passo,
      situacao:
        passo.feitos === passo.quantidade ? "concluido" : lugar === atual ? "atual" : "fechado",
    })),
  };
}

export async function cadastrarObjetivo(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  dados: CamposObjetivo,
  { agora }: Opcoes = {},
) {
  return db.transaction(async (tx) => {
    await travarObjetivos(tx, usuarioId);
    if (await verObjetivo(tx, usuarioId)) return { situacao: "ja_existe" as const };
    if (dados.prazo < (await mesAtual(tx, agora))) return { situacao: "prazo_passado" as const };
    // Um id aqui seria de um passo de outro objetivo.
    if (dados.passos.some((p) => p.id)) return { situacao: "passo_desconhecido" as const };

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
    return { situacao: "cadastrado" as const, objetivo: (await verObjetivo(tx, usuarioId))! };
  });
}

/** Exclui o objetivo e os passos. Diz se ele existia. */
export async function excluirObjetivo(
  db: Pick<Banco, "delete">,
  usuarioId: string,
  id: string,
): Promise<boolean> {
  const excluidos = await db
    .delete(objetivos)
    .where(and(eq(objetivos.usuarioId, usuarioId), eq(objetivos.id, id)))
    .returning({ id: objetivos.id });
  return excluidos.length > 0;
}

/**
 * Muda o objetivo. Os passos, quando enviados, são a lista inteira na nova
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
    const atual = await verObjetivo(tx, usuarioId);
    if (atual?.id !== id) return { situacao: "nao_encontrado" as const };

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
    return { situacao: "editado" as const, objetivo: (await verObjetivo(tx, usuarioId))! };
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
    const objetivo = await verObjetivo(tx, usuarioId);
    const lugar = objetivo?.passos.findIndex((p) => p.id === passoId) ?? -1;
    if (!objetivo || lugar < 0) return { situacao: "nao_encontrado" as const };

    const passo = objetivo.passos[lugar];
    const proximo = objetivo.passos.at(lugar + 1);
    if (passo.situacao === "fechado") return { situacao: "passo_fechado" as const };
    // Só o último concluído volta atrás: desmarcar um do meio deixaria um passo
    // concluído depois do atual. O que já foi feito no seguinte fica guardado.
    if (passo.situacao === "concluido" && proximo?.situacao === "concluido") {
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
    const novo = (await verObjetivo(tx, usuarioId))!;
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
