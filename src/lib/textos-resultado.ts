// O que as telas dizem do resultado de um bloco, e quais resultados cada um
// aceita. Não toca no banco: roda no navegador.

import {
  DIAS_ATE_PERGUNTAR,
  liberaHorario,
  pedeMotivo,
  RESULTADOS,
  type Motivo,
  type Resultado,
} from "@/lib/campos-resultado";
import { asHoras, escreverDia, noFuso } from "@/lib/horario";

/** O nome, a frase da escolha e o desenho do componente Estado. */
export const TEXTOS_RESULTADO = {
  feito: { nome: "Feito", apoio: "Terminei dentro do tempo", estado: "feito" },
  parcial: { nome: "Parcial", apoio: "Avancei, mas não acabei", estado: "parcial" },
  nao_feito: { nome: "Não feito", apoio: "Não consegui fazer", estado: "nao_feito" },
  realizado: { nome: "Realizado", apoio: "Aconteceu como combinado", estado: "feito" },
  remarcado: { nome: "Remarcado", apoio: "Mudou de dia ou de horário", estado: "pendente" },
  cancelado: { nome: "Cancelado", apoio: "Não vai mais acontecer", estado: "pendente" },
  faltei: { nome: "Faltei", apoio: "Não consegui comparecer", estado: "nao_feito" },
} as const satisfies Record<Resultado, { nome: string; apoio: string; estado: string }>;

export const NOMES_MOTIVO: Record<Motivo, string> = {
  estourou_o_tempo: "Estourou o tempo",
  interrupcao: "Interrupção",
  cansaco: "Cansaço",
  imprevisto: "Imprevisto",
  esqueci: "Esqueci",
  planejei_mal: "Planejei mal",
  outro: "Outro",
};

/** Em "outro", o nome é o que a pessoa escreveu. */
export const nomeDoMotivo = (motivo: Motivo, texto: string | null) =>
  (motivo === "outro" && texto) || NOMES_MOTIVO[motivo];

type ComResultado = {
  resultado: Resultado | null;
  motivo: Motivo | null;
  motivoTexto: string | null;
};

/** "Não feito · Imprevisto", ou null se nada deu errado. */
export function escreverFalha({ resultado, motivo, motivoTexto }: ComResultado): string | null {
  if (!resultado || !pedeMotivo(resultado)) return null;
  const { nome } = TEXTOS_RESULTADO[resultado];
  return motivo ? `${nome} · ${nomeDoMotivo(motivo, motivoTexto)}` : nome;
}

/** Por que o bloco não ocupa mais o horário dele, ou null se ainda ocupa. */
export function escreverLiberado(bloco: {
  dispensado: boolean;
  resultado: Resultado | null;
}): string | null {
  if (bloco.dispensado) return "Dispensada";
  return bloco.resultado && liberaHorario(bloco.resultado)
    ? TEXTOS_RESULTADO[bloco.resultado].nome
    : null;
}

type ParaEncerrar = {
  tipo: keyof typeof RESULTADOS;
  dia: string;
  compromissoId: string | null;
  dispensado: boolean;
};

/** Só os que a API aceita: a tela não oferece uma escolha que daria erro. */
export function resultadosPossiveis(bloco: ParaEncerrar, hoje: string): Resultado[] {
  if (bloco.dispensado) return [];
  return RESULTADOS[bloco.tipo].filter(
    (r) =>
      (bloco.dia <= hoje || liberaHorario(r)) &&
      // Remarcar abre a edição, e um compromisso excluído não tem o que editar.
      (r !== "remarcado" || bloco.compromissoId),
  );
}

type Horario = { id: string; titulo: string; dia: string; inicio: Date };

/** "A seguir: Reunião com cliente, às 14h.", ou null se não há mais nada hoje. */
export function escreverASeguir<
  Bloco extends Horario & { dispensado: boolean; resultado: Resultado | null },
>(encerrado: Horario, blocos: Bloco[], agora: Date): string | null {
  const hoje = noFuso(agora).dia;
  // Quem encerra antes da hora quer saber o que vem depois daquele bloco.
  const desde = Math.max(agora.getTime(), encerrado.inicio.getTime());
  const [proximo] = blocos
    .filter(
      (b) =>
        b.id !== encerrado.id &&
        b.dia === hoje &&
        b.inicio.getTime() > desde &&
        !b.dispensado &&
        !b.resultado,
    )
    .sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  return proximo
    ? `A seguir: ${proximo.titulo}, ${asHoras(noFuso(proximo.inicio).hora)}.`
    : null;
}

/** "Na segunda, 28 de dezembro, eu pergunto se funcionou." */
export function escreverPergunta(dia: string): string {
  const quando = escreverDia(dia);
  const em = /^(Sábado|Domingo)/.test(quando) ? "No" : "Na";
  return `${em} ${quando.charAt(0).toLowerCase()}${quando.slice(1)}, eu pergunto se funcionou.`;
}

export type AcaoCombinada = { blocoId: string; acao: string; perguntarEm: string };

/** "Há 7 dias você decidiu: “Estudar às 7h”.", ou mais, se a pessoa demorou a abrir o app. */
export function escreverDecisao(
  { acao, perguntarEm }: Omit<AcaoCombinada, "blocoId">,
  hoje: string,
): string {
  const atraso = Math.round((Date.parse(hoje) - Date.parse(perguntarEm)) / 86_400_000);
  // O ponto da frase fica depois das aspas.
  return `Há ${DIAS_ATE_PERGUNTAR + atraso} dias você decidiu: “${acao.replace(/\.$/, "")}”.`;
}
