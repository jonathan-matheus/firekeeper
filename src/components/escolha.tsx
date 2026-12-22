import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"button">, "children"> & {
  titulo: string;
  apoio: string;
  /** A saída sugerida pelo app. */
  sugerida?: boolean;
};

/** Uma das saídas de uma folha, como "Trocar" ou "Manter". Um toque já resolve. */
export function Escolha({ titulo, apoio, sugerida, className = "", ...resto }: Props) {
  return (
    <button
      type="button"
      className={`flex min-h-[76px] w-full cursor-pointer flex-col justify-center gap-0.5 rounded-grande px-4 text-left disabled:cursor-default disabled:opacity-60 ${sugerida ? "border-(length:--borda-forte) border-destaque bg-hoje" : "border-(length:--borda-media) border-linha"} ${className}`}
      {...resto}
    >
      <span className="w-full texto-titulo-secao">{titulo}</span>
      <span className="w-full texto-rotulo-normal text-texto-apoio">{apoio}</span>
    </button>
  );
}
