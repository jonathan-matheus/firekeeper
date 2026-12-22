import type { ComponentProps } from "react";

const TIPOS = {
  unica: { caixa: "bg-destaque text-texto", horario: "" },
  rotina: { caixa: "bg-rotina text-texto", horario: "text-texto-apoio" },
  compromisso: {
    caixa: "bg-compromisso text-texto-invertido",
    horario: "text-texto-invertido-apoio",
  },
};

type Props = Omit<ComponentProps<"button">, "children"> & {
  tipo: keyof typeof TIPOS;
  titulo: string;
  horario: string;
};

/** Bloco na grade da semana. A altura vem da grade, conforme a duração. */
export function BlocoSemana({ tipo, titulo, horario, className = "", ...resto }: Props) {
  return (
    <button
      type="button"
      className={`flex min-h-[49px] w-full cursor-pointer flex-col items-start overflow-hidden rounded-medio px-[9px] pt-[7px] pb-(--espaco-8) text-left ${TIPOS[tipo].caixa} ${className}`}
      {...resto}
    >
      <span className="w-full truncate texto-legenda-forte">{titulo}</span>
      <span className={`w-full truncate texto-mini ${TIPOS[tipo].horario}`}>{horario}</span>
    </button>
  );
}
