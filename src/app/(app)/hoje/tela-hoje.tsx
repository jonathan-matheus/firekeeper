"use client";

import { Cabecalho } from "@/components/cabecalho";
import { escreverDia } from "@/lib/horario";
import { acharDestaque } from "@/lib/linha-do-tempo";

import { BotaoNovo } from "../cadastro/botao-novo";
import { Detalhe } from "../detalhe/detalhe";
import { Encerrar } from "../encerrar/encerrar";
import { useAgora } from "../use-agora";
import type { BlocoDoDia } from "./bloco";
import { BlocoEmDestaque } from "./bloco-em-destaque";
import { LinhaDoTempo } from "./linha-do-tempo";
import { ListaDoDia } from "./lista-do-dia";

type Props = {
  /** Como "2026-12-22". */
  dia: string;
  /** Os do dia e o da véspera que passou da meia-noite. */
  blocos: BlocoDoDia[];
  /** A primeira hora mostrada, igual no servidor e no navegador. */
  carregadaEm: Date;
};

export function TelaHoje({ dia, blocos, carregadaEm }: Props) {
  const agora = useAgora({ hoje: dia, carregadaEm, cadaMs: 1000 });
  const destaque = acharDestaque(blocos, agora);
  // No celular, o bloco do cartão não se repete na lista.
  const daLista = blocos.filter((b) => b.id !== destaque?.bloco.id);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-(--espaco-16) lg:gap-y-[26px] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-x-[30px]">
      <Cabecalho titulo="Hoje" apoio={escreverDia(dia)} acoes={<BotaoNovo />} />
      {destaque && (
        <div className="xl:col-start-2 xl:row-start-2">
          <BlocoEmDestaque {...destaque} agora={agora} />
        </div>
      )}
      <div className="xl:col-start-1 xl:row-start-2">
        {!blocos.length && (
          <p className="rounded-cartao bg-superficie p-(--espaco-20) texto-corpo-normal text-texto-apoio">
            Nada marcado para hoje.
          </p>
        )}
        {!!daLista.length && <ListaDoDia dia={dia} blocos={daLista} className="lg:hidden" />}
        {!!blocos.length && (
          <LinhaDoTempo dia={dia} blocos={blocos} agora={agora} className="max-lg:hidden" />
        )}
      </div>
      <Detalhe blocos={blocos} hoje={dia} agora={agora} />
      <Encerrar blocos={blocos} hoje={dia} tela="Hoje" />
    </div>
  );
}
