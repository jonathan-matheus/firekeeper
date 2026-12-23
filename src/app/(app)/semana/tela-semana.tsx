"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { BotaoIcone } from "@/components/botao-icone";
import { Cabecalho } from "@/components/cabecalho";
import { escreverSemana, somarDias } from "@/lib/horario";
import { montarSemana } from "@/lib/linha-do-tempo";
import type { Conflito } from "@/lib/textos-conflito";

import { useAvisos } from "../avisos";
import { BotaoNovo } from "../cadastro/botao-novo";
import { FolhaConflito } from "../conflito/folha-conflito";
import { Detalhe } from "../detalhe/detalhe";
import { Encerrar } from "../encerrar/encerrar";
import { EstaSemana } from "../esta-semana";
import type { BlocoDoDia } from "../hoje/bloco";
import { useAgora } from "../use-agora";
import { AvisoConflito } from "./aviso-conflito";
import { Grade } from "./grade";
import { ListaDaSemana } from "./lista";
import { Miniatura } from "./miniatura";
import { Totais, type TotaisDaSemana } from "./totais";

type Props = {
  agenda: {
    hoje: string;
    de: string;
    ate: string;
    vespera: BlocoDoDia[];
    dias: { dia: string; blocos: BlocoDoDia[] }[];
    totais: TotaisDaSemana;
    conflitos: Conflito[];
  };
  /** Para a folha de encerrar. */
  motivosFrequentes: string[];
  carregadaEm: Date;
};

export function TelaSemana({ agenda, motivosFrequentes, carregadaEm }: Props) {
  const { hoje, de, ate, vespera, dias, totais, conflitos } = agenda;
  // Aqui não há cronômetro: a marca de agora anda devagar.
  const agora = useAgora({ hoje, carregadaEm, cadaMs: 15_000 });
  const router = useRouter();
  const { aberto } = useAvisos();
  const pedido = useSearchParams().get("dia");

  const blocos = [...vespera, ...dias.flatMap((d) => d.blocos)];
  const semana = montarSemana(blocos, dias.map((d) => d.dia));
  const escolhido =
    semana.dias.find((d) => d.dia === pedido) ??
    semana.dias.find((d) => d.dia === hoje) ??
    semana.dias[0];

  const irPara = (dia: string) => router.push(`/semana?dia=${dia}`, { scroll: false });
  const trocar = (dias: number) => {
    const segunda = somarDias(de, dias);
    // Na semana de hoje, já abre em hoje.
    irPara(hoje >= segunda && hoje <= somarDias(segunda, 6) ? hoje : segunda);
  };
  // O mesmo limite da API: um ano à frente.
  const limite = `${Number(hoje.slice(0, 4)) + 1}${hoje.slice(4)}`;

  // A semana já está carregada: muda só o endereço, sem ir ao servidor.
  const escolher = (dia: string) =>
    window.history.replaceState(null, "", `/semana?dia=${dia}`);
  const emConflito = new Set(conflitos.flatMap((c) => [c.blocoId, ...c.compromissoBlocoIds]));

  return (
    // Com o aviso na tela, sobra espaço embaixo para ele não cobrir os últimos blocos.
    <div
      className={`grid grid-cols-[minmax(0,1fr)] gap-(--espaco-16) lg:gap-y-[26px] ${conflitos.length ? "pb-[72px]" : ""}`}
    >
      <Cabecalho
        titulo="Semana"
        apoio={escreverSemana(de, ate)}
        aoLado={
          <>
            <div className="flex gap-1.5 lg:gap-(--espaco-8)">
              <EstaSemana de={de} hoje={hoje} href={`/semana?dia=${hoje}`} lugar="cabecalho" />
              <BotaoIcone icone="esquerda" rotulo="Semana anterior" onClick={() => trocar(-7)} />
              <BotaoIcone
                icone="direita"
                rotulo="Próxima semana"
                disabled={somarDias(de, 7) > limite}
                onClick={() => trocar(7)}
              />
            </div>
            <Totais totais={totais} className="max-xl:hidden" />
          </>
        }
        acoes={<BotaoNovo />}
      />
      <EstaSemana de={de} hoje={hoje} href={`/semana?dia=${hoje}`} lugar="linha" />
      <Totais totais={totais} className="max-lg:hidden xl:hidden" />
      <Grade {...semana} hoje={hoje} agora={agora} emConflito={emConflito} className="max-lg:hidden" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-(--espaco-16) lg:hidden">
        <Miniatura
          {...semana}
          hoje={hoje}
          escolhido={escolhido.dia}
          emConflito={emConflito}
          aoEscolher={escolher}
        />
        <ListaDaSemana
          dia={escolhido.dia}
          hoje={hoje}
          blocos={escolhido.itens
            .map((item) => item.bloco)
            .sort((a, b) => +a.inicio - +b.inicio || +a.termino - +b.termino)}
        />
      </div>
      {/* O "Desfazer" de agora há pouco usa o mesmo lugar, e vem antes. */}
      {!aberto && (
        <AvisoConflito
          conflitos={conflitos}
          blocos={blocos}
          escolhido={escolhido.dia}
          aoEscolher={escolher}
        />
      )}
      <Detalhe blocos={blocos} hoje={hoje} agora={agora} />
      <Encerrar
        blocos={blocos}
        motivosFrequentes={motivosFrequentes}
        hoje={hoje}
        tela="Semana"
      />
      <FolhaConflito conflitos={conflitos} blocos={blocos} />
    </div>
  );
}
