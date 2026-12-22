// Os resultados de um bloco e o que cada um pede. Não toca no banco: a tela
// usa as mesmas listas, e as tabelas também. Por isso a importação relativa:
// scripts/conta.ts roda sem o Next.

import { texto } from "./campos.ts";

export const RESULTADOS = {
  rotina: ["feito", "parcial", "nao_feito"],
  compromisso: ["realizado", "remarcado", "cancelado", "faltei"],
} as const;
export const TODOS_OS_RESULTADOS = [...RESULTADOS.rotina, ...RESULTADOS.compromisso] as const;
export type Resultado = (typeof TODOS_OS_RESULTADOS)[number];

export const MOTIVOS = [
  "estourou_o_tempo",
  "interrupcao",
  "cansaco",
  "imprevisto",
  "esqueci",
  "planejei_mal",
] as const;
export type Motivo = (typeof MOTIVOS)[number];

/** "Manter" se a ação funcionou, ou "rever". */
export const AVALIACOES = ["manter", "rever"] as const;
export type Avaliacao = (typeof AVALIACOES)[number];

/** Quanto tempo a ação tem para mostrar se funciona. */
export const DIAS_ATE_PERGUNTAR = 7;

/** Os que só terminam com o motivo, uma frase e a ação preventiva. */
export const pedeMotivo = (resultado: Resultado) =>
  resultado === "parcial" || resultado === "nao_feito" || resultado === "faltei";

/** O horário ficou livre: não ocupa a agenda nem conta nas horas. */
export const liberaHorario = (resultado: Resultado | null) =>
  resultado === "remarcado" || resultado === "cancelado";

export type CamposResultado = {
  resultado: Resultado;
  /** Os três juntos, ou nenhum. */
  falha: { motivo: Motivo; motivoTexto: string; acao: string } | null;
};

export const FRASE_MAXIMA = 280;

const umDe = <T extends string>(lista: readonly T[], valor: unknown) =>
  lista.find((item) => item === valor);

export const lerAvaliacao = (valor: unknown) => umDe(AVALIACOES, valor);

/** Os três campos do motivo só são lidos quando o resultado pede. */
export function lerResultado(
  corpo: Record<string, unknown> | null,
): { campos: CamposResultado } | { problema: string } {
  const resultado = umDe(TODOS_OS_RESULTADOS, corpo?.resultado);
  if (!resultado) return { problema: "Escolha um resultado que exista." };
  if (!pedeMotivo(resultado)) return { campos: { resultado, falha: null } };

  const motivo = umDe(MOTIVOS, corpo?.motivo);
  if (!motivo) return { problema: "Escolha o motivo." };
  const motivoTexto = texto(corpo?.motivoTexto, FRASE_MAXIMA);
  if (!motivoTexto) {
    return { problema: `Conte o que houve, em até ${FRASE_MAXIMA} caracteres.` };
  }
  const acao = texto(corpo?.acao, FRASE_MAXIMA);
  if (!acao) {
    return { problema: `Escreva o que vai fazer diferente, em até ${FRASE_MAXIMA} caracteres.` };
  }
  return { campos: { resultado, falha: { motivo, motivoTexto, acao } } };
}
