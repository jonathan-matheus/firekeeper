"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { BotaoIcone } from "./botao-icone";

type Props = {
  titulo: string;
  apoio?: string;
  /** Fica acima do título, ao lado do botão de fechar. */
  etiqueta?: ReactNode;
  /**
   * Ocupa a tela toda no celular e não fecha com um clique fora, para ninguém
   * perder o que digitou. É a do formulário.
   */
  cheia?: boolean;
  /** Também não fecha com um clique fora, mas sem ocupar a tela toda. */
  presa?: boolean;
  aoFechar: () => void;
  children: ReactNode;
  /** Fica sempre à vista, embaixo. */
  rodape?: ReactNode;
};

/**
 * Sobe de baixo, no celular, e abre à direita, no PC, sem sair da tela de trás.
 * É um <dialog>: o navegador prende o foco nela e a fecha com o Esc.
 */
export function Folha({ titulo, apoio, etiqueta, cheia, presa, aoFechar, children, rodape }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idDoTitulo = useId();

  useEffect(() => {
    if (!dialogo.current?.open) dialogo.current?.showModal();
  }, []);

  const lados = cheia ? "px-(--espaco-20) lg:px-(--espaco-24)" : "px-(--espaco-24)";
  const cabecalho = (
    <>
      <h2 id={idDoTitulo} className="texto-titulo-folha wrap-anywhere">
        {titulo}
      </h2>
      {apoio && <p className="mt-(--espaco-4) texto-rotulo-normal text-texto-apoio">{apoio}</p>}
    </>
  );
  return (
    <dialog
      ref={dialogo}
      aria-labelledby={idDoTitulo}
      onCancel={(evento) => {
        // Quem fecha é quem abriu, tirando a folha da tela.
        evento.preventDefault();
        aoFechar();
      }}
      onClose={() => {
        // No segundo Esc seguido, o navegador fecha sem perguntar.
        if (!dialogo.current?.open) aoFechar();
      }}
      onClick={(evento) => {
        // O clique no véu chega como clique no próprio <dialog>.
        if (!cheia && !presa && evento.target === evento.currentTarget) aoFechar();
      }}
      className={`fixed m-0 max-w-none flex-col text-texto backdrop:bg-escuro/45 open:flex lg:inset-y-0 lg:right-0 lg:left-auto lg:h-dvh lg:max-h-none lg:w-[430px] ${
        cheia
          ? "inset-0 h-dvh max-h-none w-full bg-fundo"
          : "inset-x-0 top-auto bottom-0 max-h-[90dvh] w-full rounded-t-folha bg-superficie lg:top-0 lg:rounded-none"
      }`}
    >
      {!cheia && (
        <span
          aria-hidden="true"
          className="absolute top-2.5 left-1/2 h-[5px] w-11 -translate-x-1/2 rounded-circulo bg-borda lg:hidden"
        />
      )}
      <header
        className={`flex shrink-0 justify-between gap-(--espaco-12) ${etiqueta ? "items-center" : "items-start"} lg:pt-(--espaco-32) ${cheia ? "pt-[52px]" : "pt-7"} ${lados}`}
      >
        {etiqueta ?? <div className="min-w-0 pt-(--espaco-4)">{cabecalho}</div>}
        <BotaoIcone
          icone="fechar"
          rotulo="Fechar"
          tom={cheia ? "claro" : "fundo"}
          onClick={aoFechar}
        />
      </header>
      {etiqueta && <div className={`shrink-0 pt-3.5 ${lados}`}>{cabecalho}</div>}
      <div
        className={`min-h-0 flex-1 overflow-y-auto ${cheia ? "pt-(--espaco-16) pb-(--espaco-20)" : `${etiqueta ? "pt-[22px]" : "pt-7"} ${rodape ? "pb-(--espaco-12)" : "pb-(--espaco-32)"}`} ${lados}`}
      >
        {children}
      </div>
      {rodape && (
        <footer
          className={`flex shrink-0 gap-(--espaco-12) pt-(--espaco-12) lg:pb-7 ${cheia ? "pb-(--espaco-16)" : "pb-(--espaco-32)"} ${lados}`}
        >
          {rodape}
        </footer>
      )}
    </dialog>
  );
}
