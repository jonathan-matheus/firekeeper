"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { escreverDia, noFuso } from "@/lib/horario";
import { acharDestaque } from "@/lib/linha-do-tempo";

import { BotaoNovo } from "../cadastro/botao-novo";
import { Detalhe } from "../detalhe/detalhe";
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
  const agora = useAgora(carregadaEm);
  const router = useRouter();

  // Uma tela aberta desde ontem busca o novo dia. Insiste, porque o relógio do
  // aparelho pode estar adiantado em relação ao do servidor.
  const virou = noFuso(agora).dia > dia;
  useEffect(() => {
    if (!virou) return;
    router.refresh();
    const insistir = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(insistir);
  }, [virou, router]);

  // O celular pode ter ficado horas com o app no fundo.
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [router]);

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
      <Detalhe blocos={blocos} />
    </div>
  );
}

/** O relógio, de segundo em segundo. */
function useAgora(inicial: Date) {
  const [agora, setAgora] = useState(inicial);
  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(relogio);
  }, []);
  return agora;
}
