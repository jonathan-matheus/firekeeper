import { BotaoLink } from "@/components/botao";
import { Chama } from "@/components/marca";
import { acharChamada } from "@/lib/links";
import { escreverContagem, progresso } from "@/lib/linha-do-tempo";

import { useEndereco } from "../use-endereco";
import { horaDe, LinkDoBloco, type BlocoDoDia } from "./bloco";

// A Única Coisa é a única laranja. Os outros usam a cor do tipo.
const CORES = {
  unica: { cartao: "bg-destaque text-texto", trilho: "bg-destaque-trilho", barra: "bg-escuro" },
  rotina: { cartao: "bg-rotina text-texto", trilho: "bg-borda", barra: "bg-escuro" },
  compromisso: {
    cartao: "bg-compromisso text-texto-invertido",
    trilho: "bg-texto-apoio",
    barra: "bg-destaque",
  },
};

type Props = { bloco: BlocoDoDia; comecou: boolean; agora: Date };

/** O bloco que está acontecendo, com o tempo que resta, ou A Única Coisa que vem. */
export function BlocoEmDestaque({ bloco, comecou, agora }: Props) {
  const cores = CORES[bloco.unicaCoisa ? "unica" : bloco.tipo];
  const chamada = acharChamada(bloco);
  const endereco = useEndereco();
  return (
    <div
      className={`relative rounded-cartao p-(--espaco-20) xl:p-(--espaco-24) ${cores.cartao}`}
    >
      <div className="flex items-center justify-between gap-(--espaco-12)">
        <p className="flex items-center gap-0.5 texto-rotulo-forte">
          {bloco.unicaCoisa && <Chama className="fill-current" />}
          {bloco.unicaCoisa ? "A Única Coisa" : "Agora"}
        </p>
        <p className="texto-rotulo-normal">{`${horaDe(bloco.inicio)} às ${horaDe(bloco.termino)}`}</p>
      </div>
      <h2 className="mt-1 truncate texto-titulo-destaque">
        <LinkDoBloco bloco={bloco}>{bloco.titulo}</LinkDoBloco>
      </h2>
      <p role="timer" className="mt-1 flex items-baseline gap-2.5">
        {/* Algarismos da mesma largura: o texto não treme a cada segundo. */}
        <span className="texto-relogio tabular-nums">
          {escreverContagem(comecou ? bloco.termino : bloco.inicio, agora)}
        </span>
        <span className="texto-rotulo-normal">{comecou ? "restantes" : "para começar"}</span>
      </p>
      {comecou && (
        <div
          aria-hidden="true"
          className={`mt-(--espaco-12) h-2 overflow-hidden rounded-circulo ${cores.trilho}`}
        >
          <div
            className={`h-full rounded-circulo ${cores.barra}`}
            style={{ width: `${progresso(bloco, agora) * 100}%` }}
          />
        </div>
      )}
      {chamada && (
        <BotaoLink
          href={chamada.url}
          target="_blank"
          rel="noopener noreferrer"
          // No cartão laranja, o botão laranja sumiria.
          tipo={bloco.unicaCoisa ? "principal" : "destaque"}
          tamanho="grande"
          icone="video"
          className="relative mt-(--espaco-16)"
        >
          {`Entrar no ${chamada.chamada}`}
        </BotaoLink>
      )}
      {comecou && (
        <BotaoLink
          href={endereco({ encerrar: bloco.id })}
          scroll={false}
          // No cartão escuro, o botão escuro sumiria.
          tipo={bloco.tipo === "compromisso" ? "destaque" : "principal"}
          className={`relative w-full ${chamada ? "mt-(--espaco-12)" : "mt-(--espaco-16)"}`}
        >
          Encerrar bloco
        </BotaoLink>
      )}
    </div>
  );
}
