import { diaCurto, escreverDia } from "@/lib/horario";
import type { SemanaMontada } from "@/lib/linha-do-tempo";
import { escreverLiberado } from "@/lib/textos-resultado";

import type { BlocoDoDia } from "../hoje/bloco";

const CORES = {
  unica: "bg-destaque",
  rotina: "bg-rotina",
  compromisso: "bg-compromisso",
  dispensado: "border-(length:--borda-media) border-borda bg-superficie",
};

type Props = SemanaMontada<BlocoDoDia> & {
  hoje: string;
  escolhido: string;
  emConflito: Set<string>;
  aoEscolher: (dia: string) => void;
};

/** A semana em miniatura, no celular: só as cores. Tocar num dia mostra a lista dele. */
export function Miniatura({ dias, de, ate, hoje, escolhido, emConflito, aoEscolher }: Props) {
  const total = (ate - de) * 60;
  return (
    <div className="flex h-[266px] gap-0.5 rounded-cartao bg-superficie px-(--espaco-8)">
      {dias.map(({ dia, itens }) => {
        const ehHoje = dia === hoje;
        const { semana, numero } = diaCurto(dia);
        return (
          <button
            key={dia}
            type="button"
            aria-pressed={dia === escolhido}
            aria-label={`${escreverDia(dia)}, ${itens.length === 1 ? "1 bloco" : `${itens.length} blocos`}`}
            onClick={() => aoEscolher(dia)}
            className={`flex min-w-0 flex-1 cursor-pointer flex-col items-center rounded-grande border-(length:--borda-media) pt-(--espaco-12) pb-[9px] ${dia === escolhido ? "border-destaque bg-hoje" : "border-transparent"} ${ehHoje ? "text-destaque-texto" : ""}`}
          >
            <span className={`texto-legenda-forte ${ehHoje ? "" : "text-texto-apoio"}`}>
              {semana}
            </span>
            <span className="texto-titulo-secao">{numero}</span>
            <span className="relative mt-3.5 w-full flex-1">
              {itens.map(({ bloco, inicio, duracao, coluna, colunas, sobreposicao }) => (
                <span
                  key={bloco.id}
                  className={`absolute px-[3px] pb-0.5 ${sobreposicao === "por_cima" ? "z-1" : ""}`}
                  style={{
                    top: `${((inicio - de * 60) / total) * 100}%`,
                    height: `${(duracao / total) * 100}%`,
                    left: `${(coluna / colunas) * 100}%`,
                    width: `${100 / colunas}%`,
                  }}
                >
                  <span
                    className={`block h-full rounded-pequeno ${emConflito.has(bloco.id) ? "inset-ring-2 inset-ring-destaque-texto" : ""} ${CORES[escreverLiberado(bloco) ? "dispensado" : bloco.unicaCoisa ? "unica" : bloco.tipo]}`}
                  />
                </span>
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
