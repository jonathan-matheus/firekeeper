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
  // O que a pessoa escreve, quando nenhum dos outros serve.
  "outro",
] as const;
export type Motivo = (typeof MOTIVOS)[number];

/** "Manter" se a ação funcionou, ou "rever". */
export const AVALIACOES = ["manter", "rever"] as const;
export type Avaliacao = (typeof AVALIACOES)[number];

/** Quanto tempo a ação tem para mostrar se funciona. */
export const DIAS_ATE_PERGUNTAR = 7;

/** Os que só terminam com o motivo e a ação preventiva. */
export const pedeMotivo = (resultado: Resultado) =>
  resultado === "parcial" || resultado === "nao_feito" || resultado === "faltei";

/** O horário ficou livre: não ocupa a agenda nem conta nas horas. */
export const liberaHorario = (resultado: Resultado | null) =>
  resultado === "remarcado" || resultado === "cancelado";

export type CamposResultado = {
  resultado: Resultado;
  /** O texto é o próprio motivo em "outro", e um detalhe opcional no resto. */
  falha: { motivo: Motivo; motivoTexto: string | null; acao: string } | null;
};

export const FRASE_MAXIMA = 280;
/** Curto, porque um motivo que se repete vira um botão de escolha. */
export const OUTRO_MOTIVO_MAXIMO = 40;

/** Junta as grafias de um mesmo motivo: "Acordei tarde." e "acordei  tarde". */
export const chaveDoMotivo = (escrito: string) =>
  escrito
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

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
  const maximo = motivo === "outro" ? OUTRO_MOTIVO_MAXIMO : FRASE_MAXIMA;
  const motivoTexto = texto(corpo?.motivoTexto ?? "", maximo);
  // Só com pontuação, o motivo não teria nome para se repetir.
  if (motivoTexto === undefined || (motivo === "outro" && !chaveDoMotivo(motivoTexto))) {
    return { problema: `Conte o que houve, em até ${maximo} caracteres.` };
  }
  const acao = texto(corpo?.acao, FRASE_MAXIMA);
  if (!acao) {
    return { problema: `Escreva o que vai fazer diferente, em até ${FRASE_MAXIMA} caracteres.` };
  }
  return { campos: { resultado, falha: { motivo, motivoTexto: motivoTexto || null, acao } } };
}
