import { BotaoLink } from "@/components/botao";
import { noFuso } from "@/lib/horario";
import { acharChamada } from "@/lib/links";
import { minutosNoDia, posicionar } from "@/lib/linha-do-tempo";

import { horaDe, LinkDoBloco, nomeDoTipo, type BlocoDoDia } from "./bloco";

const HORA_PX = 58;
const px = (minutos: number) => (minutos / 60) * HORA_PX;

const CORES = {
  unica: { caixa: "bg-destaque text-texto", apoio: "" },
  rotina: { caixa: "bg-rotina text-texto", apoio: "text-texto-apoio" },
  compromisso: { caixa: "bg-compromisso text-texto-invertido", apoio: "text-texto-invertido-apoio" },
  dispensado: {
    caixa: "border-(length:--borda-media) border-borda bg-superficie text-texto-apoio",
    apoio: "",
  },
};

type Props = { dia: string; blocos: BlocoDoDia[]; agora: Date; className: string };

/** O dia por hora, no PC, com a marca de agora. */
export function LinhaDoTempo({ dia, blocos, agora, className }: Props) {
  const { itens, de, ate } = posicionar(blocos, dia);
  const marca = minutosNoDia(agora, dia) - de * 60;
  const mostraMarca = marca >= 0 && marca <= (ate - de) * 60;
  const horas = Array.from({ length: ate - de + 1 }, (_, i) => i);

  return (
    <div className={`rounded-cartao bg-superficie py-(--espaco-24) ${className}`}>
      <div className="relative" style={{ height: px((ate - de) * 60) + 1 }}>
        {horas.map((i) => (
          <div key={i} aria-hidden="true" className="absolute inset-x-0" style={{ top: px(i * 60) }}>
            {/* O número some quando a etiqueta de agora passa por cima dele. */}
            {!(mostraMarca && Math.abs(px(marca - i * 60)) < 20) && (
              <span className="absolute left-(--espaco-20) -translate-y-1/2 texto-rotulo-normal text-texto-apoio">
                {`${(de + i) % 24}h`}
              </span>
            )}
            <div className="absolute right-(--espaco-24) left-16 h-px bg-linha" />
          </div>
        ))}
        <ul className="absolute inset-y-0 right-7 left-[72px]">
          {itens.map(({ bloco, inicio, duracao, coluna, colunas }) => (
            <li
              key={bloco.id}
              className="absolute"
              style={{
                top: px(inicio - de * 60) + 3,
                height: px(duracao) - 5,
                left: `calc(${(coluna / colunas) * 100}% + ${coluna ? 2 : 0}px)`,
                width: `calc(${100 / colunas}% - ${coluna ? 2 : 0}px)`,
              }}
            >
              <Bloco bloco={bloco} duracao={duracao} dividido={colunas > 1} />
            </li>
          ))}
        </ul>
        {mostraMarca && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-2 left-3 flex -translate-y-1/2 items-center"
            style={{ top: px(marca) }}
          >
            <span className="flex h-[22px] w-[52px] items-center justify-center rounded-circulo bg-escuro texto-mini text-texto-invertido">
              {noFuso(agora).hora}
            </span>
            <span className="h-0.5 flex-1 bg-escuro" />
          </div>
        )}
      </div>
    </div>
  );
}

type PropsBloco = {
  bloco: BlocoDoDia;
  duracao: number;
  /** Divide a largura com outro bloco do mesmo horário. */
  dividido: boolean;
};

function Bloco({ bloco, duracao, dividido }: PropsBloco) {
  const cores = CORES[bloco.dispensado ? "dispensado" : bloco.unicaCoisa ? "unica" : bloco.tipo];
  const destaque = bloco.unicaCoisa && !bloco.dispensado;
  const horario = `${horaDe(bloco.inicio)} às ${horaDe(bloco.termino)}`;
  const apoio = `${nomeDoTipo(bloco)} · ${bloco.dispensado ? "dispensada" : horario}`;
  // Num bloco curto, tudo fica numa linha só.
  const curto = duracao < 55;
  const chamada = bloco.dispensado ? null : acharChamada(bloco);
  return (
    <div
      className={`relative flex h-full items-center overflow-hidden rounded-medio pl-[18px] ${chamada ? (curto ? "pr-0" : "pr-3.5") : "pr-[18px]"} ${cores.caixa}`}
    >
      <div
        className={`flex min-w-0 flex-1 ${curto ? "items-center gap-(--espaco-8)" : `flex-col self-start ${destaque ? "gap-1 pt-2" : "pt-1.5"}`}`}
      >
        <LinkDoBloco
          bloco={bloco}
          className={`max-w-full shrink-0 truncate ${curto ? "texto-rotulo-forte" : destaque ? "texto-titulo-secao" : "texto-corpo-forte"}`}
        >
          {bloco.titulo}
        </LinkDoBloco>
        <span className={`min-w-0 truncate texto-legenda-normal ${cores.apoio}`}>{apoio}</span>
      </div>
      {chamada && (
        <BotaoLink
          href={chamada.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Entrar no ${chamada.chamada}: ${bloco.titulo}`}
          // No bloco laranja, o botão laranja sumiria.
          tipo={destaque ? "principal" : "destaque"}
          tamanho="pequeno"
          icone="video"
          className="relative ml-(--espaco-8) max-h-full"
        >
          {!dividido && "Entrar"}
        </BotaoLink>
      )}
    </div>
  );
}
