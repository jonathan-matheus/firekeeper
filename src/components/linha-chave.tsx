"use client";

import { Chave } from "./chave";

type Props = {
  titulo: string;
  apoio: string;
  ligada: boolean;
  aoMudar: (ligada: boolean) => void;
};

/** Uma opção que liga e desliga, com a explicação embaixo. */
export function LinhaChave({ titulo, apoio, ligada, aoMudar }: Props) {
  return (
    <div className="flex min-h-[58px] items-center justify-between gap-(--espaco-12) rounded-grande bg-superficie px-(--espaco-16) py-(--espaco-8)">
      <div className="min-w-0">
        <p className="texto-corpo-forte">{titulo}</p>
        <p className="texto-legenda-normal text-texto-apoio">{apoio}</p>
      </div>
      <Chave ligada={ligada} aoMudar={aoMudar} rotulo={titulo} />
    </div>
  );
}
