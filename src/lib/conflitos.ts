// Conflito é um compromisso em cima de uma rotina. As saídas mexem só no bloco
// da rotina, naquele dia: mover, dispensar ou manter os dois.

import { and, asc, between, eq } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos } from "@/db/schema";
import { COLUNAS_BLOCO, gerarBlocos, travarAgenda } from "@/lib/blocos";
import { liberaHorario } from "@/lib/campos-resultado";
import { emMilissegundos, instante, momentoLocal } from "@/lib/fuso";
import { somarDias } from "@/lib/horario";

export type Saida =
  /** O início do novo horário, como "10:00", no mesmo dia. */
  { acao: "mover"; inicio: string } | { acao: "dispensar" } | { acao: "manter" };
export type Acao = Saida["acao"];

type Horario = { inicio: Date; termino: Date };
type Periodo = { de: string; ate?: string; agora?: Date };
/** Só para os testes. Sem ele, vale o relógio do banco. */
type Opcoes = { agora?: Date };

const COLUNAS = {
  ...COLUNAS_BLOCO,
  mantidoCom: blocos.mantidoCom,
  fimDoDia: emMilissegundos(momentoLocal(blocos.dia, "00:00", 1)),
};

const sobrepoe = (a: Horario, b: Horario) => a.inicio < b.termino && b.inicio < a.termino;

/** Gera os blocos do período e devolve os conflitos que esperam uma decisão. */
export async function acharConflitos(
  db: Pick<Banco, "select" | "transaction">,
  usuarioId: string,
  periodo: Periodo,
) {
  const { ocupados, agora } = await lerOcupados(db, usuarioId, periodo);
  const { de, ate = de } = periodo;
  return ocupados
    .filter((b) => b.dia >= de && b.dia <= ate)
    .flatMap((bloco) => {
      const compromissos = emCimaDe(bloco, ocupados, agora);
      if (!compromissos.length) return [];
      return {
        dia: bloco.dia,
        blocoId: bloco.id,
        compromissoBlocoIds: compromissos.map((c) => c.id),
        // Um compromisso da semana seguinte não está na lista de quem pediu esta.
        titulos: compromissos.map((c) => c.titulo),
        encontro: new Date(Math.max(bloco.inicio.getTime(), compromissos[0].inicio.getTime())),
        sugestao: sugerirHorario(bloco, ocupados, agora),
      };
    });
}

export async function resolverConflito(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  blocoId: string,
  saida: Saida,
  { agora: relogio }: Opcoes = {},
) {
  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    const dia = await diaDaRotina(tx, usuarioId, blocoId);
    if (!dia) return { situacao: "nao_encontrado" as const };
    const { ocupados, agora } = await lerOcupados(tx, usuarioId, { de: dia, agora: relogio });

    const bloco = ocupados.find((b) => b.id === blocoId);
    const compromissos = bloco ? emCimaDe(bloco, ocupados, agora) : [];
    if (!bloco || !compromissos.length) return { situacao: "sem_conflito" as const };

    let mudanca: Partial<typeof blocos.$inferInsert>;
    if (saida.acao === "mover") {
      const [{ inicio }] = await tx
        .select({ inicio: emMilissegundos(momentoLocal(dia, saida.inicio)) })
        .from(blocos)
        .where(eq(blocos.id, blocoId));
      const novo = comDuracaoDe(bloco, inicio);
      // A agenda pode ter mudado desde que a pessoa viu a sugestão.
      if (inicio < agora || !livre(novo, bloco, ocupados)) {
        return { situacao: "horario_indisponivel" as const };
      }
      mudanca = { ...novo, movidoDe: bloco.movidoDe ?? bloco.inicio };
    } else if (saida.acao === "dispensar") {
      mudanca = { dispensado: true };
    } else {
      const ids = compromissos.flatMap((c) => c.compromissoId ?? []);
      mudanca = { mantidoCom: [...bloco.mantidoCom, ...ids] };
    }

    const [resolvido] = await tx
      .update(blocos)
      .set(mudanca)
      .where(and(eq(blocos.usuarioId, usuarioId), eq(blocos.id, blocoId)))
      .returning(COLUNAS_BLOCO);
    return { situacao: "resolvido" as const, bloco: resolvido };
  });
}

/** Desfaz uma das saídas. O bloco movido volta ao horário de antes. */
export async function desfazerSaida(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  blocoId: string,
  acao: Acao,
  { agora: relogio }: Opcoes = {},
) {
  return db.transaction(async (tx) => {
    await travarAgenda(tx, usuarioId);
    const dia = await diaDaRotina(tx, usuarioId, blocoId);
    if (!dia) return { situacao: "nao_encontrado" as const };
    await gerarBlocos(tx, usuarioId, { de: dia, agora: relogio });

    const doBloco = and(eq(blocos.usuarioId, usuarioId), eq(blocos.id, blocoId));
    const [bloco] = await tx
      .select({ ...COLUNAS, agora: emMilissegundos(instante(relogio)) })
      .from(blocos)
      .where(doBloco);
    if (!bloco) return { situacao: "nao_encontrado" as const };
    if (bloco.resultado || bloco.termino.getTime() <= bloco.agora) {
      return { situacao: "bloco_terminado" as const };
    }

    let mudanca: Partial<typeof blocos.$inferInsert> | undefined;
    if (acao === "mover" && bloco.movidoDe) {
      const antes = comDuracaoDe(bloco, bloco.movidoDe.getTime());
      // Voltar para um horário que já passou poria o bloco direto no histórico.
      if (antes.termino.getTime() <= bloco.agora) {
        return { situacao: "horario_indisponivel" as const };
      }
      mudanca = { ...antes, movidoDe: null };
    } else if (acao === "dispensar" && bloco.dispensado) {
      mudanca = { dispensado: false };
    } else if (acao === "manter" && bloco.mantidoCom.length) {
      mudanca = { mantidoCom: [] };
    }
    if (!mudanca) return { situacao: "nada_para_desfazer" as const };

    await tx.update(blocos).set(mudanca).where(doBloco);
    // A rotina pode ter mudado de horário enquanto o bloco estava movido.
    await gerarBlocos(tx, usuarioId, { de: dia, agora: relogio });
    const [desfeito] = await tx.select(COLUNAS_BLOCO).from(blocos).where(doBloco);
    return { situacao: "desfeito" as const, bloco: desfeito };
  });
}

async function diaDaRotina(db: Pick<Banco, "select">, usuarioId: string, blocoId: string) {
  const [bloco] = await db
    .select({ dia: blocos.dia })
    .from(blocos)
    .where(
      and(eq(blocos.usuarioId, usuarioId), eq(blocos.id, blocoId), eq(blocos.tipo, "rotina")),
    );
  return bloco?.dia;
}

/** Os blocos que ocupam horário no período, em ordem. O dispensado não ocupa. */
async function lerOcupados(
  db: Pick<Banco, "select" | "transaction">,
  usuarioId: string,
  { de, ate = de, agora }: Periodo,
) {
  // Um dia a mais de cada lado, por causa do que passa da meia-noite.
  const [antes, depois] = [somarDias(de, -1), somarDias(ate, 1)];
  await gerarBlocos(db, usuarioId, { de: antes, ate: depois, agora });
  const lista = await db
    .select({ ...COLUNAS, agora: emMilissegundos(instante(agora)) })
    .from(blocos)
    .where(
      and(
        eq(blocos.usuarioId, usuarioId),
        between(blocos.dia, antes, depois),
        eq(blocos.dispensado, false),
      ),
    )
    .orderBy(asc(blocos.inicio), asc(blocos.termino), asc(blocos.id));
  return {
    ocupados: lista.filter((b) => !liberaHorario(b.resultado)),
    agora: lista[0]?.agora ?? 0,
  };
}

type Ocupado = Awaited<ReturnType<typeof lerOcupados>>["ocupados"][number];

/** Os compromissos em conflito com a rotina. O que terminou ou tem resultado não avisa mais. */
function emCimaDe(bloco: Ocupado, ocupados: Ocupado[], agora: number) {
  if (bloco.tipo !== "rotina" || bloco.resultado || bloco.termino.getTime() <= agora) return [];
  return ocupados.filter(
    (c) =>
      c.tipo === "compromisso" &&
      !c.resultado &&
      c.termino.getTime() > agora &&
      sobrepoe(bloco, c) &&
      !(c.compromissoId && bloco.mantidoCom.includes(c.compromissoId)),
  );
}

const comDuracaoDe = ({ inicio, termino }: Horario, novoInicio: number): Horario => ({
  inicio: new Date(novoInicio),
  termino: new Date(novoInicio + termino.getTime() - inicio.getTime()),
});

const livre = (horario: Horario, bloco: Ocupado, ocupados: Ocupado[]) =>
  ocupados.every((o) => o.id === bloco.id || !sobrepoe(horario, o));

/**
 * O primeiro horário livre do mesmo dia depois do atual ou, se não houver, o
 * último antes dele. Não passa da meia-noite, a não ser que a rotina já passe,
 * nem começa antes do primeiro bloco do dia, para não sugerir a madrugada.
 */
function sugerirHorario(bloco: Ocupado, ocupados: Ocupado[], agora: number): Horario | null {
  const atual = bloco.inicio.getTime();
  const duracao = bloco.termino.getTime() - atual;
  const primeiro = Math.min(
    ...ocupados.filter((o) => o.dia === bloco.dia).map((o) => o.inicio.getTime()),
  );
  const limite = Math.max(bloco.fimDoDia, bloco.termino.getTime());

  // Todo horário livre encosta em algum bloco: basta testar essas pontas.
  const outros = ocupados.filter((o) => o.id !== bloco.id);
  const depois = outros
    .map((o) => o.termino.getTime())
    .filter((inicio) => inicio > atual)
    .sort((a, b) => a - b);
  const antes = outros
    .map((o) => o.inicio.getTime() - duracao)
    .filter((inicio) => inicio < atual)
    .sort((a, b) => b - a);

  for (const inicio of [...depois, ...antes]) {
    if (inicio < agora || inicio < primeiro) continue;
    if (inicio >= bloco.fimDoDia || inicio + duracao > limite) continue;
    const horario = comDuracaoDe(bloco, inicio);
    if (livre(horario, bloco, ocupados)) return horario;
  }
  return null;
}
