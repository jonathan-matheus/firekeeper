import Link from "next/link";
import type { ComponentProps } from "react";

const TIPOS = {
  unica: { caixa: "bg-destaque text-texto", horario: "" },
  rotina: { caixa: "bg-rotina text-texto", horario: "text-texto-apoio" },
  compromisso: {
    caixa: "bg-compromisso text-texto-invertido",
    horario: "text-texto-invertido-apoio",
  },
  dispensado: {
    caixa: "border-(length:--borda-media) border-borda bg-superficie text-texto-apoio",
    horario: "",
  },
};

type Props = Omit<ComponentProps<typeof Link>, "children"> & {
  tipo: keyof typeof TIPOS;
  titulo: string;
  horario: string;
  /** Num bloco baixo só cabe o título, e num alto ele pode ter duas linhas. */
  altura?: "baixa" | "normal" | "alta";
  /** Quando outro bloco cobre o começo deste. */
  textoNoFim?: boolean;
  emConflito?: boolean;
};

/** Bloco na grade da semana. A altura vem da grade, conforme a duração. */
export function BlocoSemana({
  tipo,
  titulo,
  horario,
  altura = "normal",
  textoNoFim,
  emConflito,
  className = "",
  ...resto
}: Props) {
  const curto = altura === "baixa";
  return (
    <Link
      className={`flex w-full flex-col overflow-hidden rounded-medio px-[9px] ${curto ? "justify-center" : "pt-[7px] pb-(--espaco-8)"} ${textoNoFim ? "justify-end" : ""} ${emConflito ? "inset-ring-2 inset-ring-destaque-texto" : ""} ${TIPOS[tipo].caixa} ${className}`}
      {...resto}
    >
      <span className={`w-full texto-legenda-forte ${altura === "alta" ? "line-clamp-2 shrink-0 wrap-anywhere" : "truncate"}`}>{titulo}</span>
      <span className={curto ? "sr-only" : `w-full truncate texto-mini ${TIPOS[tipo].horario}`}>
        {horario}
      </span>
    </Link>
  );
}
