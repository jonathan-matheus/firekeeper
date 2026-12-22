import { BotaoLink } from "@/components/botao";
import { Estado } from "@/components/estado";

import { acharChamada } from "@/lib/links";
import { escreverFalha, escreverLiberado, TEXTOS_RESULTADO } from "@/lib/textos-resultado";

import { horaDe, LinkDoBloco, nomeDoTipo, type BlocoDoDia } from "./bloco";

type Props = { dia: string; blocos: BlocoDoDia[]; className: string };

/** Os blocos do dia em ordem, no celular. */
export function ListaDoDia({ dia, blocos, className }: Props) {
  // O da véspera vem primeiro, com a hora de ontem: sem dizer isso, confunde.
  const quando = (bloco: BlocoDoDia) =>
    escreverLiberado(bloco)?.toLowerCase() ??
    `${bloco.dia < dia ? "de ontem, " : ""}até ${horaDe(bloco.termino)}`;
  return (
    <ul className={`rounded-cartao bg-superficie px-(--espaco-16) ${className}`}>
      {blocos.map((bloco) => {
        const liberado = !!escreverLiberado(bloco);
        const falha = escreverFalha(bloco);
        // Depois do resultado, não há mais em que entrar.
        const chamada = liberado || bloco.resultado ? null : acharChamada(bloco);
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
                className={`block truncate texto-corpo-forte ${liberado ? "text-texto-apoio" : ""}`}
              >
                {bloco.titulo}
              </LinkDoBloco>
              <p
                className={`truncate texto-legenda-normal ${falha || (bloco.unicaCoisa && !liberado) ? "text-destaque-texto" : "text-texto-apoio"}`}
              >
                {falha ?? `${nomeDoTipo(bloco)} · ${chamada?.chamada ?? quando(bloco)}`}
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
            {/* O que saiu da agenda não espera resultado. */}
            {!liberado &&
              (bloco.resultado ? (
                <Estado {...TEXTOS_RESULTADO[bloco.resultado]} />
              ) : (
                <Estado estado="pendente" />
              ))}
          </li>
        );
      })}
    </ul>
  );
}
