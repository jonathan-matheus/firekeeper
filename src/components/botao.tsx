import type { ComponentProps } from "react";

const TIPOS = {
  principal: "bg-escuro text-texto-invertido",
  secundario: "border-(length:--borda-media) border-borda text-texto",
  destaque: "bg-destaque text-texto",
};

const TAMANHOS = {
  // Ocupa a largura toda: é a ação principal de uma tela ou folha.
  grande: "h-(--tamanho-botao) w-full rounded-grande texto-corpo-forte",
  medio: "h-(--tamanho-toque) rounded-grande px-(--espaco-24) texto-corpo-forte",
  pequeno: "h-10 rounded-medio px-(--espaco-20) texto-rotulo-forte",
};

type Props = ComponentProps<"button"> & {
  tipo?: keyof typeof TIPOS;
  tamanho?: keyof typeof TAMANHOS;
};

export function Botao({
  tipo = "principal",
  tamanho = "medio",
  type = "button",
  className = "",
  ...resto
}: Props) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-(--espaco-8) whitespace-nowrap disabled:cursor-default disabled:opacity-60 ${TIPOS[tipo]} ${TAMANHOS[tamanho]} ${className}`}
      {...resto}
    />
  );
}
