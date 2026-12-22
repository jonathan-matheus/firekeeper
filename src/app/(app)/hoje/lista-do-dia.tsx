import { BotaoLink } from "@/components/botao";
import { Estado } from "@/components/estado";

import { acharChamada } from "@/lib/links";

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
      {blocos.map((bloco) => {
        const chamada = bloco.dispensado ? null : acharChamada(bloco);
        return (
          <li
            key={bloco.id}
            className="relative flex h-[72px] items-center border-b-(length:--borda-fina) border-linha last:border-b-0"
          >
            <span className="w-[52px] shrink-0 texto-rotulo-forte text-texto-apoio">
              {horaDe(bloco.inicio)}
            </span>
            <div className="min-w-0 flex-1 pr-2.5">
              <LinkDoBloco
                bloco={bloco}
                className={`block truncate texto-corpo-forte ${bloco.dispensado ? "text-texto-apoio" : ""}`}
              >
                {bloco.titulo}
              </LinkDoBloco>
              <p
                className={`truncate texto-legenda-normal ${bloco.unicaCoisa && !bloco.dispensado ? "text-destaque-texto" : "text-texto-apoio"}`}
              >
                {`${nomeDoTipo(bloco)} · ${chamada?.chamada ?? quando(bloco)}`}
              </p>
            </div>
            {chamada && (
              <BotaoLink
                href={chamada.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Entrar no ${chamada.chamada}: ${bloco.titulo}`}
                tipo="destaque"
                tamanho="quadrado"
                icone="video"
                className="relative mr-2.5"
              />
            )}
            {/* Dispensado não espera resultado. */}
            {!bloco.dispensado && <Estado estado="pendente" />}
          </li>
        );
      })}
    </ul>
  );
}
