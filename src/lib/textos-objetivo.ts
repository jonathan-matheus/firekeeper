// Os textos e as escolhas da tela Objetivos. Não toca no banco: serve também
// para o navegador.

import { asHoras, escreverHora, NOMES_DOS_DIAS, maiuscula, noFuso } from "@/lib/horario";
import type { Objetivo } from "@/lib/objetivos";
import type { Rotina } from "@/lib/rotinas";

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const ANOS_A_FRENTE = 10;

/** "2029-12" vira "dezembro de 2029". */
export function escreverMes(mes: string): string {
  const [ano, numero] = mes.split("-");
  return `${MESES[Number(numero) - 1]} de ${ano}`;
}

/**
 * Os meses para escolher, separados por ano. Um prazo já gravado que ficou fora
 * da lista entra também: sem ele, editar só o título trocaria o prazo.
 */
export function mesesParaEscolher(mesAtual: string, gravado?: string) {
  const primeiroAno = Number(mesAtual.slice(0, 4));
  const meses = Array.from({ length: (ANOS_A_FRENTE + 1) * 12 }, (_, i) => {
    const ano = primeiroAno + Math.floor(i / 12);
    return `${ano}-${String((i % 12) + 1).padStart(2, "0")}`;
  }).filter((mes) => mes >= mesAtual);
  if (gravado && !meses.includes(gravado)) meses.push(gravado);

  const anos = new Map<string, { valor: string; texto: string }[]>();
  for (const valor of meses.sort()) {
    const ano = valor.slice(0, 4);
    anos.set(ano, [...(anos.get(ano) ?? []), { valor, texto: maiuscula(escreverMes(valor)) }]);
  }
  return [...anos].map(([nome, opcoes]) => ({ nome, opcoes }));
}

type ParaFoco = {
  dia: string;
  inicio: Date;
  termino: Date;
  unicaCoisa: boolean;
  dispensado: boolean;
  resultado: string | null;
};

/** A Única Coisa que ainda está por fazer: a primeira, na ordem recebida. */
export const acharFoco = <Bloco extends ParaFoco>(blocos: Bloco[], agora: Date) =>
  blocos.find((b) => b.unicaCoisa && !b.dispensado && !b.resultado && b.termino > agora) ?? null;

export function escreverFoco(bloco: Pick<ParaFoco, "dia" | "inicio" | "termino">, hoje: string) {
  const eHoje = bloco.dia === hoje;
  const semana = NOMES_DOS_DIAS[new Date(`${bloco.dia}T00:00:00Z`).getUTCDay()];
  const [inicio, termino] = [bloco.inicio, bloco.termino].map((m) => noFuso(m).hora);
  return {
    pergunta: `O que, se eu fizer ${eHoje ? "hoje" : "amanhã"}, deixa todo o resto mais fácil?`,
    // "9h às 11h", e "à 1h" quando passa da meia-noite.
    reservado: `Reservado: ${eHoje ? "hoje" : semana}, ${escreverHora(inicio)} ${asHoras(termino)}`,
  };
}

/**
 * O caminho de um bloco até o objetivo, ou null se a rotina dele não leva a
 * nenhum. Um compromisso nunca leva.
 */
export function acharCaminho(
  bloco: { titulo: string; rotinaId: string | null } | undefined,
  rotinas: Pick<Rotina, "id" | "objetivoId">[],
  objetivo: Objetivo | null,
) {
  const rotina = bloco?.rotinaId && rotinas.find((r) => r.id === bloco.rotinaId);
  if (!bloco || !rotina || !objetivo || rotina.objetivoId !== objetivo.id) return null;
  const atual = objetivo.passos.find((p) => p.situacao === "atual");
  return {
    hoje: bloco.titulo,
    passo: atual
      ? `${atual.titulo} · ${atual.feitos} de ${atual.quantidade}`
      : "Todos os passos concluídos",
    objetivo: objetivo.titulo,
  };
}
