import type { ComponentProps, ReactNode } from "react";

import { Icone } from "./icones";

const CAIXA =
  "h-(--tamanho-toque) w-full rounded-grande border-(length:--borda-media) bg-superficie px-3 texto-corpo-normal outline-none focus:border-destaque";

function Rotulo({ para, children }: { para: string; children: ReactNode }) {
  return (
    <label htmlFor={para} className="texto-rotulo-forte text-texto-apoio">
      {children}
    </label>
  );
}

type PropsCampo = Omit<ComponentProps<"input">, "id"> & {
  id: string;
  rotulo: string;
  /** Mensagem do erro. Também deixa o contorno em destaque. */
  erro?: string | null;
  /** O valor é um endereço: aparece na cor de link. */
  link?: boolean;
};

export function Campo({ id, rotulo, erro, link, className = "", ...resto }: PropsCampo) {
  return (
    <div className={`flex flex-col gap-(--espaco-4) ${className}`}>
      <Rotulo para={id}>{rotulo}</Rotulo>
      <input
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={`${CAIXA} ${erro ? "border-destaque" : "border-borda"} ${link ? "text-destaque-texto" : ""}`}
        {...resto}
      />
      {erro && (
        <p id={`${id}-erro`} role="alert" className="mt-1.5 texto-rotulo-forte text-destaque-texto">
          {erro}
        </p>
      )}
    </div>
  );
}

type PropsEscolha = Omit<ComponentProps<"button">, "id" | "children" | "value"> & {
  id: string;
  rotulo: string;
  valor: string;
};

/** Campo com seta: não se digita nele, ele abre uma escolha. */
export function CampoEscolha({ id, rotulo, valor, className = "", ...resto }: PropsEscolha) {
  return (
    <div className={`flex flex-col gap-(--espaco-4) ${className}`}>
      <Rotulo para={id}>{rotulo}</Rotulo>
      <button
        type="button"
        id={id}
        // O nome do botão vira o rótulo, então o valor vai como descrição.
        aria-describedby={`${id}-valor`}
        className={`${CAIXA} flex cursor-pointer items-center justify-between border-borda pr-2 text-left`}
        {...resto}
      >
        <span id={`${id}-valor`} className="truncate">
          {valor}
        </span>
        <span className="text-texto-apoio">
          <Icone nome="direita" />
        </span>
      </button>
    </div>
  );
}
