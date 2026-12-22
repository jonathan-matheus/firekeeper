import type { ComponentProps, ReactNode } from "react";

import { Icone } from "./icones";

const BORDA =
  "w-full rounded-grande border-(length:--borda-media) bg-superficie texto-corpo-normal outline-none focus:border-destaque";
const CAIXA = `h-(--tamanho-toque) px-3.5 ${BORDA}`;

/** O texto do erro, ligado ao campo pelo id. */
export function MensagemDeErro({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-0.5 texto-rotulo-forte text-destaque-texto">
      {children}
    </p>
  );
}

const ROTULOS = {
  normal: "texto-rotulo-forte text-texto-apoio",
  pergunta: "texto-corpo-forte",
  escondido: "sr-only",
};

type PropsRotulo = { para: string; tipo?: keyof typeof ROTULOS; children: ReactNode };

function Rotulo({ para, tipo = "normal", children }: PropsRotulo) {
  return (
    <label htmlFor={para} className={ROTULOS[tipo]}>
      {children}
    </label>
  );
}

type PropsCampo = Omit<ComponentProps<"input">, "id"> & {
  id: string;
  rotulo: string;
  /**
   * Mensagem do erro. Também deixa o contorno em destaque. Com `true`, só o
   * contorno: a mensagem aparece em outro lugar, ligada pelo aria-describedby.
   */
  erro?: string | boolean | null;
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
        aria-describedby={typeof erro === "string" ? `${id}-erro` : undefined}
        className={`${CAIXA} ${erro ? "border-destaque" : "border-borda"} ${link ? "text-destaque-texto" : ""}`}
        {...resto}
      />
      {typeof erro === "string" && <MensagemDeErro id={`${id}-erro`}>{erro}</MensagemDeErro>}
    </div>
  );
}

type PropsTexto = Omit<ComponentProps<"textarea">, "id" | "rows"> & {
  id: string;
  rotulo: string;
  /** Quantas linhas já aparecem vazias. Ele cresce com o texto. */
  linhas?: 1 | 2;
  /**
   * "pergunta" é o rótulo grande da folha de encerrar. "escondido" fica só para
   * o leitor de tela, quando o que vem antes já explica o campo.
   */
  tipoDoRotulo?: "normal" | "pergunta" | "escondido";
};

/** Campo de várias linhas. */
export function CampoTexto({
  id,
  rotulo,
  linhas = 1,
  tipoDoRotulo = "normal",
  className = "",
  ...resto
}: PropsTexto) {
  return (
    <div
      className={`flex flex-col ${tipoDoRotulo === "pergunta" ? "gap-(--espaco-8)" : "gap-(--espaco-4)"} ${className}`}
    >
      <Rotulo para={id} tipo={tipoDoRotulo}>
        {rotulo}
      </Rotulo>
      <textarea
        id={id}
        rows={linhas}
        className={`field-sizing-content resize-none border-borda px-3.5 placeholder:text-texto-apoio py-[11px] ${linhas === 2 ? "min-h-[72px]" : "min-h-(--tamanho-toque)"} ${BORDA}`}
        {...resto}
      />
    </div>
  );
}

type PropsData = {
  id: string;
  rotulo: string;
  /** "2026-12-23", ou vazio. */
  valor: string;
  /** O mesmo dia, como a pessoa lê. */
  texto: string;
  aoMudar: (valor: string) => void;
  erro?: string | null;
};

/** Campo de data: mostra o dia por extenso e abre o calendário do aparelho. */
export function CampoData({ id, rotulo, valor, texto, aoMudar, erro }: PropsData) {
  return (
    <div className="flex flex-col gap-(--espaco-4)">
      <Rotulo para={id}>{rotulo}</Rotulo>
      <div
        className={`relative flex items-center justify-between pr-2 focus-within:border-destaque ${CAIXA} ${erro ? "border-destaque" : "border-borda"}`}
      >
        <span aria-hidden="true" className="truncate">
          {texto}
        </span>
        <span className="text-texto-apoio">
          <Icone nome="direita" />
        </span>
        {/* O campo de verdade fica por cima, invisível: o calendário, o teclado
            e o leitor de tela são os do próprio navegador. */}
        <input
          id={id}
          type="date"
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value)}
          onClick={(evento) => {
            try {
              evento.currentTarget.showPicker();
            } catch {
              // O navegador não deixa abrir por aqui: dá para digitar a data.
            }
          }}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${id}-erro` : undefined}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      {erro && <MensagemDeErro id={`${id}-erro`}>{erro}</MensagemDeErro>}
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
