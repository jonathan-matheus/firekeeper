import Link from "next/link";
import type { ComponentProps } from "react";

import { Icone, type NomeDoIcone } from "./icones";

const TIPOS = {
  principal: "bg-escuro text-texto-invertido",
  secundario: "border-(length:--borda-media) border-borda text-texto",
  destaque: "bg-destaque text-texto",
};

const TAMANHOS = {
  // Ocupa a largura toda: é a ação principal de uma tela ou folha.
  grande: "h-(--tamanho-botao) w-full rounded-grande",
  medio: "h-(--tamanho-toque) rounded-grande texto-corpo-forte",
  pequeno: "h-10 rounded-medio texto-rotulo-forte",
  // Só o ícone: precisa de um aria-label.
  quadrado: "size-11 rounded-medio",
};

// Com ícone, o botão fica mais justo, e o texto do grande cresce.
const COM_ICONE = {
  grande: { sem: "texto-corpo-forte", com: "texto-titulo-secao" },
  medio: { sem: "px-(--espaco-24)", com: "px-3.5" },
  pequeno: { sem: "px-(--espaco-20)", com: "px-(--espaco-16)" },
  quadrado: { sem: "", com: "" },
};

type Aparencia = {
  tipo?: keyof typeof TIPOS;
  tamanho?: keyof typeof TAMANHOS;
  icone?: NomeDoIcone;
};

const classes = ({ tipo = "principal", tamanho = "medio", icone }: Aparencia) =>
  `inline-flex shrink-0 cursor-pointer items-center justify-center gap-(--espaco-8) whitespace-nowrap disabled:cursor-default disabled:opacity-60 ${TIPOS[tipo]} ${TAMANHOS[tamanho]} ${COM_ICONE[tamanho][icone ? "com" : "sem"]}`;

export function Botao({
  tipo,
  tamanho,
  icone,
  type = "button",
  className = "",
  children,
  ...resto
}: ComponentProps<"button"> & Aparencia) {
  return (
    <button
      type={type}
      className={`${classes({ tipo, tamanho, icone })} ${className}`}
      {...resto}
    >
      {icone && <Icone nome={icone} />}
      {children}
    </button>
  );
}

/** Com a aparência de botão, mas leva a um endereço. */
export function BotaoLink({
  tipo,
  tamanho,
  icone,
  className = "",
  children,
  ...resto
}: ComponentProps<typeof Link> & Aparencia) {
  return (
    <Link className={`${classes({ tipo, tamanho, icone })} ${className}`} {...resto}>
      {icone && <Icone nome={icone} />}
      {children}
    </Link>
  );
}
