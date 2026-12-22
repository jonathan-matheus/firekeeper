import type { ComponentProps } from "react";

import { Icone, type NomeDoIcone } from "./icones";

const TONS = {
  escuro: "bg-escuro text-texto-invertido",
  // Sobre o fundo da tela.
  claro: "bg-superficie text-texto",
  // Sobre uma folha ou um cartão, que já são claros.
  fundo: "bg-fundo text-texto",
};

const TAMANHOS = { grande: "size-(--tamanho-toque)", medio: "size-11" };

type Props = Omit<ComponentProps<"button">, "children" | "aria-label"> & {
  icone: NomeDoIcone;
  /** O que o botão faz. Só o leitor de tela mostra, por isso é obrigatório. */
  rotulo: string;
  tom?: keyof typeof TONS;
  tamanho?: keyof typeof TAMANHOS;
};

export function BotaoIcone({
  icone,
  rotulo,
  tom = "claro",
  tamanho = "medio",
  type = "button",
  className = "",
  ...resto
}: Props) {
  return (
    <button
      type={type}
      aria-label={rotulo}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-circulo disabled:cursor-default disabled:opacity-60 ${TONS[tom]} ${TAMANHOS[tamanho]} ${className}`}
      {...resto}
    >
      <Icone nome={icone} />
    </button>
  );
}
