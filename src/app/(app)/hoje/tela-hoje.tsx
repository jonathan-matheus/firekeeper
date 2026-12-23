"use client";

import { Cabecalho } from "@/components/cabecalho";
import { escreverDia } from "@/lib/horario";
import { acharDestaque } from "@/lib/linha-do-tempo";
import type { Objetivo } from "@/lib/objetivos";
import type { Rotina } from "@/lib/rotinas";
import { acharCaminho } from "@/lib/textos-objetivo";
import type { AcaoCombinada } from "@/lib/textos-resultado";

import { BotaoNovo } from "../cadastro/botao-novo";
import { Detalhe } from "../detalhe/detalhe";
import { Encerrar } from "../encerrar/encerrar";
import { useAgora } from "../use-agora";
import type { BlocoDoDia } from "./bloco";
import { BlocoEmDestaque } from "./bloco-em-destaque";
import { Caminho } from "./caminho";
import { Funcionou } from "./funcionou";
import { LinhaDoTempo } from "./linha-do-tempo";
import { ListaDoDia } from "./lista-do-dia";

type Props = {
  /** Como "2026-12-22". */
  dia: string;
  /** Os do dia e o da véspera que passou da meia-noite. */
  blocos: BlocoDoDia[];
  /** As que esperam o "Funcionou?", da mais antiga para a mais nova. */
  acoes: AcaoCombinada[];
  /** Para mostrar aonde o bloco em destaque leva. */
  rotinas: Pick<Rotina, "id" | "objetivoId">[];
  objetivo: Objetivo | null;
  /** Para a folha de encerrar. */
  motivosFrequentes: string[];
  /** A primeira hora mostrada, igual no servidor e no navegador. */
  carregadaEm: Date;
};

export function TelaHoje({
  dia,
  blocos,
  acoes,
  rotinas,
  objetivo,
  motivosFrequentes,
  carregadaEm,
}: Props) {
  const agora = useAgora({ hoje: dia, carregadaEm, cadaMs: 1000 });
  const destaque = acharDestaque(blocos, agora);
  const caminho = acharCaminho(destaque?.bloco, rotinas, objetivo);
  // No celular, o bloco do cartão não se repete na lista.
  const daLista = blocos.filter((b) => b.id !== destaque?.bloco.id);
  // Uma por vez, para a pergunta não virar uma lista de cobranças.
  const [acao] = acoes;
  return (
    // No PC, a última linha estica: os cartões da direita ficam juntos, no alto.
    // Sem nenhum deles, a coluna some, e a linha do tempo ocupa a largura toda.
    <div
      className={`grid grid-cols-[minmax(0,1fr)] gap-(--espaco-16) lg:gap-y-[26px] ${
        destaque || acao
          ? "xl:grid-rows-[auto_auto_1fr] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-x-[30px]"
          : ""
      }`}
    >
      <Cabecalho titulo="Hoje" apoio={escreverDia(dia)} acoes={<BotaoNovo />} />
      {destaque && (
        <div className="flex flex-col gap-(--espaco-20) xl:col-start-2 xl:row-start-2">
          <BlocoEmDestaque {...destaque} agora={agora} />
          {caminho && <Caminho caminho={caminho} className="max-lg:hidden" />}
        </div>
      )}
      <div className="xl:col-start-1 xl:row-span-2 xl:row-start-2">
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
      {acao && (
        <div className={`xl:col-start-2 ${destaque ? "xl:row-start-3 xl:-mt-1.5" : "xl:row-start-2"}`}>
          <Funcionou key={acao.blocoId} acao={acao} hoje={dia} />
        </div>
      )}
      <Detalhe blocos={blocos} hoje={dia} agora={agora} />
      <Encerrar
        blocos={blocos}
        motivosFrequentes={motivosFrequentes}
        hoje={dia}
        tela="Hoje"
      />
    </div>
  );
}
