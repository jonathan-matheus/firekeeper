// Os números da revisão de uma semana, de segunda a domingo.
//
// Um bloco entra na conta quando já terminou ou já tem resultado. Os que
// terminaram sem resultado contam no total: se ficassem de fora, quem só marca o
// que fez teria sempre 100%. Não entram os dispensados, os remarcados e os
// cancelados, porque ninguém deixou de cumprir nada.

import { and, asc, between, eq, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos } from "@/db/schema";
import { gerarBlocos } from "@/lib/blocos";
import { chaveDoMotivo, liberaHorario, type Motivo, type Resultado } from "@/lib/campos-resultado";
import { FUSO, instante } from "@/lib/fuso";
import { noFuso, somarDias } from "@/lib/horario";

export type Revisao = Extract<Awaited<ReturnType<typeof verRevisao>>, { situacao: "ok" }>["revisao"];

type Pedido = {
  /** Um dia da semana pedida. Sem ele, vale a semana passada. */
  dia?: string;
  /** Só para os testes. Sem ele, vale o relógio do banco. */
  agora?: Date;
};

/** Repetido em horários mais espalhados que isto, o motivo não aponta para nenhum. */
const JANELA_MAXIMA_MIN = 3 * 60;

export async function verRevisao(
  db: Pick<Banco, "execute" | "select" | "transaction">,
  usuarioId: string,
  { dia, agora }: Pedido = {},
) {
  const { rows } = await db.execute<{ hoje: string; de: string; futura: boolean }>(sql`
    select
      hoje::text as hoje,
      -- No PostgreSQL, a semana começa na segunda.
      date_trunc('week', pedido)::date::text as de,
      date_trunc('week', pedido) > date_trunc('week', hoje::timestamp) as futura
    from (select (${instante(agora)} at time zone ${FUSO})::date as hoje) h
    cross join lateral (select coalesce(${dia ?? null}::date, hoje - 7)::timestamp as pedido) p
  `);
  const [{ hoje, de, futura }] = rows;
  if (futura) return { situacao: "futura" as const };

  const ate = somarDias(de, 6);
  const deAnterior = somarDias(de, -7);
  // Um dia que ninguém abriu ainda não tem blocos.
  await gerarBlocos(db, usuarioId, { de: deAnterior, ate, agora });
  const lista = await db
    .select({
      id: blocos.id,
      tipo: blocos.tipo,
      dia: blocos.dia,
      inicio: blocos.inicio,
      termino: blocos.termino,
      titulo: blocos.titulo,
      unicaCoisa: blocos.unicaCoisa,
      dispensado: blocos.dispensado,
      resultado: blocos.resultado,
      motivo: blocos.motivo,
      motivoTexto: blocos.motivoTexto,
      acao: blocos.acao,
      perguntarEm: blocos.perguntarEm,
      avaliacao: blocos.avaliacao,
      terminou: sql<boolean>`${blocos.termino} <= ${instante(agora)}`,
    })
    .from(blocos)
    .where(and(eq(blocos.usuarioId, usuarioId), between(blocos.dia, deAnterior, ate)))
    .orderBy(asc(blocos.inicio), asc(blocos.id));

  const daSemana = lista.filter((b) => b.dia >= de);
  const naConta = daSemana.filter(entraNaConta);
  const { percentual, ...cumprido } = contar(naConta);
  const anterior = contar(lista.filter((b) => b.dia < de && entraNaConta(b))).percentual;
  const quantos = (...resultados: Resultado[]) =>
    naConta.filter((b) => b.resultado && resultados.includes(b.resultado)).length;

  return {
    situacao: "ok" as const,
    revisao: {
      hoje,
      de,
      ate,
      cumprido: {
        percentual,
        ...cumprido,
        parciais: quantos("parcial"),
        naoFeitos: quantos("nao_feito", "faltei"),
        semResultado: naConta.filter((b) => !b.resultado).length,
      },
      anterior: {
        percentual: anterior,
        // Em pontos, entre os números que a tela mostra.
        diferenca: percentual === null || anterior === null ? null : percentual - anterior,
      },
      dispensados: daSemana.filter((b) => b.dispensado).length,
      // Em dias, e não em blocos. Ela é uma rotina, e por isso conta nas duas linhas.
      unicaCoisa: contarDiasDaUnica(daSemana),
      rotinas: contar(naConta.filter((b) => b.tipo === "rotina")),
      compromissos: contar(naConta.filter((b) => b.tipo === "compromisso")),
      dias: Array.from({ length: 7 }, (_, i) => {
        const dia = somarDias(de, i);
        return { dia, ...contar(naConta.filter((b) => b.dia === dia)) };
      }),
      motivos: contarMotivos(naConta),
      acoes: naConta.flatMap(({ id, titulo, dia, resultado, acao, perguntarEm, avaliacao }) =>
        acao && perguntarEm
          ? [
              {
                blocoId: id,
                titulo,
                dia,
                resultado,
                acao,
                perguntarEm,
                podeAvaliar: perguntarEm <= hoje,
                avaliacao,
              },
            ]
          : [],
      ),
    },
  };
}

type ParaContar = { dispensado: boolean; resultado: Resultado | null; terminou: boolean };

const entraNaConta = (b: ParaContar) =>
  !b.dispensado && !liberaHorario(b.resultado) && (b.terminou || !!b.resultado);

/** Sem nenhum bloco, o percentual é null, e não zero: não havia o que cumprir. */
function contar(lista: Pick<ParaContar, "resultado">[]) {
  const total = lista.length;
  const feitos = lista.filter((b) => b.resultado === "feito" || b.resultado === "realizado").length;
  return { feitos, total, percentual: total ? Math.round((feitos / total) * 100) : null };
}

/**
 * O dia só é cumprido com todos os blocos de A Única Coisa feitos. Enquanto um
 * deles ainda vem, o dia não entra na conta.
 */
function contarDiasDaUnica(lista: (ParaContar & { dia: string; unicaCoisa: boolean })[]) {
  const unicas = lista.filter((b) => b.unicaCoisa && !b.dispensado);
  const dias = [...new Set(unicas.map((b) => b.dia))]
    .map((dia) => unicas.filter((b) => b.dia === dia))
    .filter((doDia) => doDia.every(entraNaConta));
  return contar(dias.map((doDia) => doDia.find((b) => b.resultado !== "feito") ?? doDia[0]));
}

type ComMotivo = {
  motivo: Motivo | null;
  motivoTexto: string | null;
  inicio: Date;
  termino: Date;
};

/**
 * Do mais comum para o menos comum. No empate, vem antes o que apareceu
 * primeiro. Cada motivo escrito em "outro" conta como um motivo próprio.
 */
function contarMotivos(lista: ComMotivo[]) {
  const grupos = new Map<string, { motivo: Motivo; texto: string | null; vezes: ComMotivo[] }>();
  for (const b of lista) {
    if (!b.motivo) continue;
    const texto = b.motivo === "outro" ? b.motivoTexto : null;
    const chave = texto === null ? b.motivo : `outro:${chaveDoMotivo(texto)}`;
    const grupo = grupos.get(chave);
    // Vale a grafia mais recente, como nas opções da tela de encerrar.
    grupos.set(chave, { motivo: b.motivo, texto, vezes: [...(grupo?.vezes ?? []), b] });
  }
  return [...grupos.values()]
    .map(({ motivo, texto, vezes }) => ({
      motivo,
      texto,
      vezes: vezes.length,
      horario: acharHorario(vezes),
    }))
    .sort((a, b) => b.vezes - a.vezes);
}

/** A parte do dia em que o motivo se repete, ou null se não há um padrão. */
function acharHorario(vezes: ComMotivo[]) {
  if (vezes.length < 2) return null;
  const horas = vezes.map((b) => [noFuso(b.inicio).hora, noFuso(b.termino).hora]);
  // Um bloco que passa da meia-noite não tem uma parte do dia só.
  if (horas.some(([inicio, termino]) => termino <= inicio)) return null;
  const inicio = horas.map(([i]) => i).sort()[0];
  const termino = horas.map(([, t]) => t).sort().at(-1)!;
  const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
  return minutos(termino) - minutos(inicio) <= JANELA_MAXIMA_MIN ? { inicio, termino } : null;
}
