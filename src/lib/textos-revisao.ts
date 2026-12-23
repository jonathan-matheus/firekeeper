// O que a tela Revisão diz dos números. Não toca no banco: serve também para o
// navegador.

import type { Motivo, Resultado } from "@/lib/campos-resultado";
import { escreverDia, escreverHora } from "@/lib/horario";
import { nomeDoMotivo, TEXTOS_RESULTADO } from "@/lib/textos-resultado";

/** "+6 pontos", ou null quando as duas semanas foram iguais. */
export function escreverDiferenca(diferenca: number): string | null {
  if (!diferenca) return null;
  const pontos = Math.abs(diferenca);
  return `${diferenca > 0 ? "+" : "−"}${pontos} ${pontos === 1 ? "ponto" : "pontos"}`;
}

export const escreverVezes = (vezes: number) => `${vezes} ${vezes === 1 ? "vez" : "vezes"}`;

/** As frases embaixo da barra, para o percentual não surpreender. */
export function escreverNotas({
  dispensados,
  semResultado,
}: {
  dispensados: number;
  semResultado: number;
}): string[] {
  const notas = [];
  if (dispensados) {
    notas.push(
      dispensados === 1
        ? "1 bloco dispensado por conflito não entra na conta."
        : `${dispensados} blocos dispensados por conflito não entram na conta.`,
    );
  }
  if (semResultado) {
    notas.push(
      semResultado === 1
        ? "1 bloco sem resultado conta como não cumprido."
        : `${semResultado} blocos sem resultado contam como não cumpridos.`,
    );
  }
  return notas;
}

type MotivoContado = {
  motivo: Motivo;
  /** Só em "outro". */
  texto: string | null;
  vezes: number;
  horario: { inicio: string; termino: string } | null;
};

/** O que dá para aprender com o motivo mais comum. Uma vez só não é padrão. */
export function escreverLeitura([primeiro]: MotivoContado[]): string | null {
  if (!primeiro || primeiro.vezes < 2) return null;
  const { motivo, texto, vezes, horario } = primeiro;
  const comeco = `${nomeDoMotivo(motivo, texto)} apareceu ${escreverVezes(vezes)}`;
  if (!horario) return `${comeco}, em horários diferentes.`;
  const todas = vezes === 2 ? "as duas" : "todas";
  return `${comeco}, ${todas} entre ${escreverHora(horario.inicio)} e ${escreverHora(horario.termino)}.`;
}

/** "14 de dezembro" */
export const escreverData = (dia: string) => escreverDia(dia).split(", ")[1];

/** Depois do que a ação foi combinada. */
export function escreverOrigem({
  titulo,
  dia,
  resultado,
}: {
  titulo: string;
  dia: string;
  resultado: Resultado | null;
}): string {
  const quando = `em ${escreverData(dia)}`;
  if (resultado === "faltei") return `Depois de faltar em “${titulo}”, ${quando}`;
  const nome = resultado ? ` ${TEXTOS_RESULTADO[resultado].nome.toLowerCase()}` : "";
  return `Depois de “${titulo}”${nome}, ${quando}`;
}
