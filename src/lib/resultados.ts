// O resultado de cada bloco e a pergunta "Funcionou?", 7 dias depois. Toda
// função filtra pelo usuário recebido.
//
// Um bloco com resultado é histórico, mesmo antes do horário de término: a
// geração (src/lib/blocos.ts) não o muda nem o tira mais.

import { and, asc, desc, eq, isNotNull, isNull, lte, sql } from "drizzle-orm";

import type { Banco } from "@/db";
import { blocos } from "@/db/schema";
import { COLUNAS_BLOCO, travarAgenda } from "@/lib/blocos";
import {
  chaveDoMotivo,
  DIAS_ATE_PERGUNTAR,
  liberaHorario,
  RESULTADOS,
  type Avaliacao,
  type CamposResultado,
} from "@/lib/campos-resultado";
import { FUSO, instante } from "@/lib/fuso";
import { somarDias } from "@/lib/horario";
import { NOMES_MOTIVO } from "@/lib/textos-resultado";

/** Só para os testes. Sem ele, vale o relógio do banco. */
type Opcoes = { agora?: Date };

const hojeLocal = (agora?: Date) =>
  sql<string>`(${instante(agora)} at time zone ${FUSO})::date`;
const daPessoa = (usuarioId: string, blocoId: string) =>
  and(eq(blocos.usuarioId, usuarioId), eq(blocos.id, blocoId));

/** Registra o resultado, ou troca o que já existia. */
export async function registrarResultado(
  db: Pick<Banco, "transaction">,
  usuarioId: string,
  blocoId: string,
  { resultado, falha }: CamposResultado,
  { agora }: Opcoes = {},
) {
  return db.transaction(async (tx) => {
    // Editar a rotina ao mesmo tempo poderia mudar ou tirar o bloco.
    await travarAgenda(tx, usuarioId);
    const [bloco] = await tx
      .select({ ...COLUNAS_BLOCO, hoje: sql<string>`${hojeLocal(agora)}::text` })
      .from(blocos)
      .where(daPessoa(usuarioId, blocoId));
    if (!bloco) return { situacao: "nao_encontrado" as const };
    if (!RESULTADOS[bloco.tipo].some((r) => r === resultado)) {
      return { situacao: "resultado_de_outro_tipo" as const };
    }
    if (bloco.dispensado) return { situacao: "bloco_dispensado" as const };
    // Hoje vale até antes do horário, porque dá para adiantar um bloco. De
    // amanhã em diante, só se sabe que o compromisso não será naquela hora.
    if (bloco.dia > bloco.hoje && !liberaHorario(resultado)) {
      return { situacao: "bloco_futuro" as const };
    }

    // Corrigir só o motivo não faz a pergunta recomeçar.
    const mesmaAcao = !!falha && falha.acao === bloco.acao;
    const [registrado] = await tx
      .update(blocos)
      .set({
        resultado,
        resultadoEm: instante(agora),
        motivo: falha?.motivo ?? null,
        motivoTexto: falha?.motivoTexto ?? null,
        acao: falha?.acao ?? null,
        ...(!mesmaAcao && {
          perguntarEm: falha && somarDias(bloco.hoje, DIAS_ATE_PERGUNTAR),
          avaliacao: null,
        }),
      })
      .where(daPessoa(usuarioId, blocoId))
      .returning(COLUNAS_BLOCO);
    return { situacao: "registrado" as const, bloco: registrado };
  });
}

/** A partir de quantas vezes um motivo escrito em "outro" vira opção. */
const VEZES_PARA_VIRAR_OPCAO = 3;
/** Mais que isto, e a escolha deixa de ser rápida. */
const MAXIMO_DE_FREQUENTES = 6;

/**
 * Os motivos que a pessoa mais escreveu em "outro", do mais comum para o menos
 * comum, com a grafia mais recente. Saem dos próprios blocos: se ela corrigir
 * os registros, a opção some sozinha.
 */
export async function listarMotivosFrequentes(db: Pick<Banco, "select">, usuarioId: string) {
  const lista = await db
    .select({ escrito: blocos.motivoTexto })
    .from(blocos)
    .where(and(eq(blocos.usuarioId, usuarioId), eq(blocos.motivo, "outro")))
    .orderBy(desc(blocos.inicio), asc(blocos.id));

  const prontos = new Set(Object.values(NOMES_MOTIVO).map(chaveDoMotivo));
  const grupos = new Map<string, { escrito: string; vezes: number }>();
  for (const { escrito } of lista) {
    if (!escrito) continue;
    const chave = chaveDoMotivo(escrito);
    // Já existe um botão com esse nome.
    if (prontos.has(chave)) continue;
    const grupo = grupos.get(chave);
    grupos.set(chave, { escrito: grupo?.escrito ?? escrito, vezes: (grupo?.vezes ?? 0) + 1 });
  }
  return [...grupos.values()]
    .filter(({ vezes }) => vezes >= VEZES_PARA_VIRAR_OPCAO)
    .sort((a, b) => b.vezes - a.vezes)
    .slice(0, MAXIMO_DE_FREQUENTES)
    .map(({ escrito }) => escrito);
}

/** As ações que já podem ser avaliadas e ainda não foram, da mais antiga para a mais nova. */
export async function listarAcoes(
  db: Pick<Banco, "select">,
  usuarioId: string,
  { agora }: Opcoes = {},
) {
  const lista = await db
    .select({
      blocoId: blocos.id,
      titulo: blocos.titulo,
      dia: blocos.dia,
      resultado: blocos.resultado,
      acao: blocos.acao,
      perguntarEm: blocos.perguntarEm,
    })
    .from(blocos)
    .where(
      and(
        eq(blocos.usuarioId, usuarioId),
        isNotNull(blocos.acao),
        isNull(blocos.avaliacao),
        lte(blocos.perguntarEm, hojeLocal(agora)),
      ),
    )
    .orderBy(asc(blocos.perguntarEm), asc(blocos.resultadoEm), asc(blocos.id));
  // A consulta só traz quem tem os dois, mas o tipo da coluna não sabe disso.
  return lista.map((a) => ({ ...a, acao: a.acao!, perguntarEm: a.perguntarEm! }));
}

/** A resposta de "Funcionou?". Pode ser trocada depois. */
export async function avaliarAcao(
  db: Pick<Banco, "select" | "update">,
  usuarioId: string,
  blocoId: string,
  avaliacao: Avaliacao,
  { agora }: Opcoes = {},
) {
  const [avaliado] = await db
    .update(blocos)
    .set({ avaliacao })
    .where(
      and(
        daPessoa(usuarioId, blocoId),
        isNotNull(blocos.acao),
        lte(blocos.perguntarEm, hojeLocal(agora)),
      ),
    )
    .returning(COLUNAS_BLOCO);
  if (avaliado) return { situacao: "avaliado" as const, bloco: avaliado };

  const [bloco] = await db
    .select({ acao: blocos.acao })
    .from(blocos)
    .where(daPessoa(usuarioId, blocoId));
  if (!bloco) return { situacao: "nao_encontrado" as const };
  return { situacao: bloco.acao ? ("cedo_demais" as const) : ("sem_acao" as const) };
}
