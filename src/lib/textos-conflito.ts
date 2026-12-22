// O que o aviso e a folha de conflito dizem. Não toca no banco: roda no navegador.

import type { Saida } from "@/lib/conflitos";
import { escreverDia, escreverHora, juntar, noFuso } from "@/lib/horario";

type Horario = { inicio: Date; termino: Date };

export type Conflito = {
  dia: string;
  blocoId: string;
  compromissoBlocoIds: string[];
  titulos: string[];
  encontro: Date;
  sugestao: Horario | null;
};

const NUMEROS = ["", "", "dois", "três", "quatro", "cinco"];

const escreverPeriodo = ({ inicio, termino }: Horario) =>
  [inicio, termino].map((momento) => escreverHora(noFuso(momento).hora));

export function textosDoConflito({ dia, titulos, encontro, sugestao }: Conflito, rotina: string) {
  const total = titulos.length + 1;
  const quantos = NUMEROS[total] ?? String(total);
  const semana = escreverDia(dia).split(",")[0];
  const { hora } = noFuso(encontro);
  // "à 1h" e "à 0h", mas "às 9h".
  const as = /^0[01]:/.test(hora) ? "à" : "às";
  const quando = `${as} ${escreverHora(hora)}`;
  const novo = sugestao && escreverPeriodo(sugestao);
  return {
    /** O aviso, quando o dia ainda não está à vista. */
    deLonge: `${semana}, ${escreverHora(hora)}: ${quantos} blocos`,
    titulo: `${quantos[0].toUpperCase()}${quantos.slice(1)} blocos ${quando}`,
    apoio: `${semana}: ${juntar([...titulos, rotina])}`,
    mover: novo ? `${semana}, das ${novo.join(" às ")}` : "Não há horário livre neste dia",
    manter: total === 2 ? "Manter os dois" : "Manter todos",
    /** O aviso de depois, com "Desfazer". */
    feito: {
      mover: novo ? `Movida para ${novo.join(" às ")}` : "",
      dispensar: "Rotina dispensada neste dia",
      manter: `${total === 2 ? "Os dois" : "Todos"} ficam ${quando}`,
    } satisfies Record<Saida["acao"], string>,
  };
}
