import type { ComponentProps } from "react";

import { Estado, type NomeDoEstado } from "./estado";

type Props = Omit<ComponentProps<"button">, "children"> & {
  titulo: string;
  apoio: string;
  /** A saída sugerida pelo app. */
  sugerida?: boolean;
  /** O desenho do resultado, antes do texto. */
  estado?: NomeDoEstado;
};

/** Uma das saídas de uma folha, como "Trocar" ou "Manter". Um toque já resolve. */
export function Escolha({ titulo, apoio, sugerida, estado, className = "", ...resto }: Props) {
  return (
    <button
      type="button"
      className={`flex min-h-[76px] w-full cursor-pointer items-center gap-(--espaco-16) rounded-grande px-4 text-left disabled:cursor-default disabled:opacity-60 ${sugerida ? "border-(length:--borda-forte) border-destaque bg-hoje" : "border-(length:--borda-media) border-linha"} ${className}`}
      {...resto}
    >
      {estado && (
        // O título já diz o resultado.
        <span aria-hidden="true" className="flex shrink-0">
          <Estado estado={estado} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="texto-titulo-secao">{titulo}</span>
        <span className="texto-rotulo-normal text-texto-apoio">{apoio}</span>
      </span>
    </button>
  );
}
