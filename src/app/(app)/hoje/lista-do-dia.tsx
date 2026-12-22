import { Estado } from "@/components/estado";

import { horaDe, LinkDoBloco, nomeDoTipo, type BlocoDoDia } from "./bloco";

type Props = { dia: string; blocos: BlocoDoDia[]; className: string };

/** Os blocos do dia em ordem, no celular. */
export function ListaDoDia({ dia, blocos, className }: Props) {
  // O da véspera vem primeiro, com a hora de ontem: sem dizer isso, confunde.
  const quando = (bloco: BlocoDoDia) =>
    bloco.dispensado
      ? "dispensada"
      : `${bloco.dia < dia ? "de ontem, " : ""}até ${horaDe(bloco.termino)}`;
  return (
    <ul className={`rounded-cartao bg-superficie px-(--espaco-16) ${className}`}>
      {blocos.map((bloco) => (
        <li
          key={bloco.id}
          className="border-b-(length:--borda-fina) border-linha last:border-b-0"
        >
          <LinkDoBloco bloco={bloco} className="flex h-[71px] items-center">
            <span className="w-[46px] shrink-0 texto-rotulo-forte text-texto-apoio">
              {horaDe(bloco.inicio)}
            </span>
            <span className="min-w-0 flex-1 pr-(--espaco-12)">
              <span
                className={`block truncate texto-corpo-forte ${bloco.dispensado ? "text-texto-apoio" : ""}`}
              >
                {bloco.titulo}
              </span>
              <span
                className={`block truncate texto-legenda-normal ${bloco.unicaCoisa && !bloco.dispensado ? "text-destaque-texto" : "text-texto-apoio"}`}
              >
                {`${nomeDoTipo(bloco)} · ${quando(bloco)}`}
              </span>
            </span>
            {/* Dispensado não espera resultado. */}
            {!bloco.dispensado && <Estado estado="pendente" />}
          </LinkDoBloco>
        </li>
      ))}
    </ul>
  );
}
