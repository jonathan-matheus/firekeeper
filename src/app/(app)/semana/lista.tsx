import { diaCurto, escreverDia } from "@/lib/horario";
import { escreverLiberado } from "@/lib/textos-resultado";

import { horaDe, LinkDoBloco, type BlocoDoDia } from "../hoje/bloco";

const CORES = { unica: "bg-destaque", rotina: "bg-rotina", compromisso: "bg-escuro" };

type Props = { dia: string; hoje: string; blocos: BlocoDoDia[] };

/** Os blocos do dia escolhido, no celular. */
export function ListaDaSemana({ dia, hoje, blocos }: Props) {
  const nome = `${escreverDia(dia).split(",")[0]}, ${diaCurto(dia).numero}`;
  return (
    <section>
      <h2 className="texto-titulo-secao">{dia === hoje ? `${nome} · Hoje` : nome}</h2>
      {!blocos.length && (
        <p className="mt-(--espaco-8) rounded-cartao bg-superficie p-(--espaco-20) texto-corpo-normal text-texto-apoio">
          Nada marcado neste dia.
        </p>
      )}
      {!!blocos.length && (
        <ul className="mt-(--espaco-8) rounded-cartao bg-superficie px-(--espaco-16)">
          {blocos.map((bloco) => (
            <li
              key={bloco.id}
              className="relative flex h-[52px] items-center border-b-(length:--borda-fina) border-linha last:border-b-0"
            >
              <span
                aria-hidden="true"
                className={`h-[30px] w-1.5 shrink-0 rounded-circulo ${escreverLiberado(bloco) ? "bg-borda" : CORES[bloco.unicaCoisa ? "unica" : bloco.tipo]}`}
              />
              <span className="ml-2.5 w-[52px] shrink-0 texto-rotulo-forte text-texto-apoio">
                {horaDe(bloco.inicio)}
              </span>
              <LinkDoBloco
                bloco={bloco}
                className={`min-w-0 flex-1 truncate texto-corpo-forte ${escreverLiberado(bloco) ? "text-texto-apoio" : ""}`}
              >
                {bloco.titulo}
              </LinkDoBloco>
              <span className="ml-2.5 min-w-[58px] shrink-0 texto-legenda-normal text-texto-apoio">
                {escreverLiberado(bloco) ??
                  `${bloco.dia < dia ? "de ontem, " : ""}até ${horaDe(bloco.termino)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
