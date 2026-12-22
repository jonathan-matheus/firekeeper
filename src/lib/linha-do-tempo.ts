// As contas da tela Hoje: o bloco em destaque, o cronômetro e onde cada bloco
// fica na linha do tempo. Não toca no banco: roda a cada segundo no navegador.

import { noFuso } from "@/lib/horario";

type Horario = { inicio: Date; termino: Date };
type ParaDestaque = Horario & { unicaCoisa: boolean; dispensado: boolean };

/**
 * O bloco que está acontecendo. Se houver mais de um, vale A Única Coisa e,
 * depois, o que começou por último. Sem nenhum, A Única Coisa que ainda vem.
 */
export function acharDestaque<Bloco extends ParaDestaque>(blocos: Bloco[], agora: Date) {
  const valem = blocos.filter((b) => !b.dispensado && b.termino > agora);
  const [atual] = valem
    .filter((b) => b.inicio <= agora)
    .sort(
      (a, b) =>
        Number(b.unicaCoisa) - Number(a.unicaCoisa) || b.inicio.getTime() - a.inicio.getTime(),
    );
  if (atual) return { bloco: atual, comecou: true };
  const unica = valem.find((b) => b.unicaCoisa);
  return unica ? { bloco: unica, comecou: false } : null;
}

/** Quanto falta até um momento, como "00:49:12". */
export function escreverContagem(ate: Date, agora: Date): string {
  // Para cima: "00:00:00" só aparece quando acaba.
  const segundos = Math.max(0, Math.ceil((ate.getTime() - agora.getTime()) / 1000));
  return [Math.floor(segundos / 3600), Math.floor(segundos / 60) % 60, segundos % 60]
    .map((parte) => String(parte).padStart(2, "0"))
    .join(":");
}

/** Quanto do bloco já passou, de 0 a 1. */
export function progresso({ inicio, termino }: Horario, agora: Date): number {
  const parte =
    (agora.getTime() - inicio.getTime()) / (termino.getTime() - inicio.getTime());
  return Math.min(1, Math.max(0, parte));
}

const DIA_MIN = 24 * 60;

/** Os minutos desde o começo do dia. Antes dele é negativo, e depois passa de 1440. */
export function minutosNoDia(momento: Date, dia: string): number {
  const { dia: outro, hora } = noFuso(momento);
  const dias = Math.round((Date.parse(outro) - Date.parse(dia)) / 86_400_000);
  return dias * DIA_MIN + Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
}

// O menor bloco em que o título ainda cabe.
const MENOR_MIN = 30;

export type Posicao = {
  /** Em minutos desde o começo do dia. */
  inicio: number;
  duracao: number;
  /** Blocos no mesmo horário dividem a largura. */
  coluna: number;
  colunas: number;
};

/** Onde cada bloco fica, e as horas inteiras que a linha do tempo precisa mostrar. */
export function posicionar<Bloco extends Horario>(blocos: Bloco[], dia: string) {
  const itens = blocos
    .map((bloco) => {
      const inicio = Math.max(0, minutosNoDia(bloco.inicio, dia));
      const termino = Math.min(DIA_MIN, minutosNoDia(bloco.termino, dia));
      // Perto da meia-noite, o bloco curto cresce para cima, e não para fora do dia.
      const duracao = Math.max(MENOR_MIN, termino - inicio);
      return { bloco, inicio: Math.min(inicio, DIA_MIN - duracao), duracao, coluna: 0, colunas: 1 };
    })
    .sort((a, b) => a.inicio - b.inicio || b.duracao - a.duracao);

  let grupo: typeof itens = [];
  let fimDoGrupo = 0;
  const fecharGrupo = () => {
    const colunas = Math.max(0, ...grupo.map((i) => i.coluna)) + 1;
    for (const item of grupo) item.colunas = colunas;
  };
  for (const item of itens) {
    if (item.inicio >= fimDoGrupo) {
      fecharGrupo();
      grupo = [];
    }
    const ocupadas = grupo
      .filter((i) => i.inicio + i.duracao > item.inicio)
      .map((i) => i.coluna);
    while (ocupadas.includes(item.coluna)) item.coluna++;
    grupo.push(item);
    fimDoGrupo = Math.max(fimDoGrupo, item.inicio + item.duracao);
  }
  fecharGrupo();

  return {
    itens: itens as ({ bloco: Bloco } & Posicao)[],
    de: Math.floor(Math.min(DIA_MIN, ...itens.map((i) => i.inicio)) / 60),
    ate: Math.ceil(Math.max(0, ...itens.map((i) => i.inicio + i.duracao)) / 60),
  };
}

// O que a semana sempre mostra, para a grade não mudar de tamanho a cada uma.
const [PRIMEIRA_HORA, ULTIMA_HORA] = [7, 19];

export type SemanaMontada<Bloco> = {
  dias: { dia: string; itens: ({ bloco: Bloco } & Posicao)[] }[];
  /** As horas inteiras, iguais nos sete dias. */
  de: number;
  ate: number;
};

/** Põe cada bloco no seu dia. O que passa da meia-noite continua no dia seguinte. */
export function montarSemana<Bloco extends Horario & { dia: string }>(
  blocos: Bloco[],
  dias: string[],
): SemanaMontada<Bloco> {
  const montados = dias.map((dia) => ({
    dia,
    ...posicionar(
      blocos.filter((b) => b.dia === dia || (b.dia < dia && minutosNoDia(b.termino, dia) > 0)),
      dia,
    ),
  }));
  return {
    dias: montados.map(({ dia, itens }) => ({ dia, itens })),
    de: Math.min(PRIMEIRA_HORA, ...montados.map((d) => d.de)),
    ate: Math.max(ULTIMA_HORA, ...montados.map((d) => d.ate)),
  };
}
