import type { ComponentProps } from "react";

import { Icone, type NomeDoIcone } from "./icones";

const TIPOS = {
  principal: "bg-escuro text-texto-invertido",
  secundario: "border-(length:--borda-media) border-borda text-texto",
  destaque: "bg-destaque text-texto",
};

const TAMANHOS = {
  // Ocupa a largura toda: é a ação principal de uma tela ou folha.
  grande: "h-(--tamanho-botao) w-full rounded-grande texto-corpo-forte",
  medio: "h-(--tamanho-toque) rounded-grande texto-corpo-forte",
  pequeno: "h-10 rounded-medio texto-rotulo-forte",
};

// Com ícone, o botão fica mais justo.
const LATERAIS = {
  grande: { sem: "", com: "" },
  medio: { sem: "px-(--espaco-24)", com: "px-3.5" },
  pequeno: { sem: "px-(--espaco-20)", com: "px-(--espaco-16)" },
};

type Props = ComponentProps<"button"> & {
  tipo?: keyof typeof TIPOS;
  tamanho?: keyof typeof TAMANHOS;
  icone?: NomeDoIcone;
};

export function Botao({
  tipo = "principal",
  tamanho = "medio",
  icone,
  type = "button",
  className = "",
  children,
  ...resto
}: Props) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-(--espaco-8) whitespace-nowrap disabled:cursor-default disabled:opacity-60 ${TIPOS[tipo]} ${TAMANHOS[tamanho]} ${LATERAIS[tamanho][icone ? "com" : "sem"]} ${className}`}
      {...resto}
    >
      {icone && <Icone nome={icone} />}
      {children}
    </button>
  );
}
