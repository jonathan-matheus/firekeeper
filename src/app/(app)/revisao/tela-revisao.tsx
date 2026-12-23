import { Cabecalho } from "@/components/cabecalho";
import { escreverSemana } from "@/lib/horario";
import type { Revisao } from "@/lib/revisao";
import { escreverNotas } from "@/lib/textos-revisao";

import { EstaSemana } from "../esta-semana";
import { Acoes } from "./acoes";
import { Cumprido } from "./cumprido";
import { DiaADia } from "./dia-a-dia";
import { Motivos } from "./motivos";
import { TrocarSemana } from "./trocar-semana";

export const TITULO = (
  <>
    Revisão<span className="max-lg:hidden"> da semana</span>
  </>
);

export function TelaRevisao({ revisao }: { revisao: Revisao }) {
  const { hoje, de, ate, cumprido, dispensados, dias, motivos, acoes } = revisao;
  return (
    <div className="flex flex-col gap-(--espaco-16) lg:gap-[26px]">
      <Cabecalho
        titulo={TITULO}
        apoio={escreverSemana(de, ate)}
        acoes={<TrocarSemana de={de} hoje={hoje} />}
      />
      <EstaSemana de={de} hoje={hoje} href={`/revisao?semana=${hoje}`} lugar="linha" />
      {cumprido.total ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-(--espaco-16) lg:gap-(--espaco-20) xl:grid-cols-2">
          <Cumprido revisao={revisao} />
          <DiaADia dias={dias} />
          <Motivos motivos={motivos} />
          <Acoes key={de} acoes={acoes} />
        </div>
      ) : (
        <p className="rounded-cartao bg-superficie p-(--espaco-20) texto-corpo-normal text-texto-apoio">
          {["Nenhum bloco para revisar nesta semana.", ...escreverNotas({ dispensados, semResultado: 0 })].join(" ")}
        </p>
      )}
    </div>
  );
}
