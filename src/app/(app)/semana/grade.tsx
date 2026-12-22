import { BlocoSemana } from "@/components/bloco-semana";
import { diaCurto } from "@/lib/horario";
import { minutosNoDia, type SemanaMontada } from "@/lib/linha-do-tempo";
import { escreverLiberado } from "@/lib/textos-resultado";

import { horaDe, type BlocoDoDia } from "../hoje/bloco";
import { useEndereco } from "../use-endereco";

const HORA_PX = 53;
const px = (minutos: number) => (minutos / 60) * HORA_PX;

type Props = SemanaMontada<BlocoDoDia> & { 
  hoje: string;
  agora: Date;
  emConflito: Set<string>;
  className: string;
};

/** Os sete dias por hora, no PC. */
export function Grade({ dias, de, ate, hoje, agora, emConflito, className }: Props) {
  const endereco = useEndereco();
  const horas = Array.from({ length: ate - de + 1 }, (_, i) => i);
  const altura = px((ate - de) * 60);
  const marca = minutosNoDia(agora, hoje) - de * 60;
  const mostraMarca = marca >= 0 && marca <= (ate - de) * 60;

  return (
    <div className={`relative flex overflow-hidden rounded-cartao bg-superficie ${className}`}>
      <div aria-hidden="true" className="w-[52px] shrink-0 pt-[84px]">
        <div className="relative" style={{ height: altura }}>
          {horas.map((i) => (
            <span
              key={i}
              className="absolute left-3.5 -translate-y-1/2 texto-legenda-normal text-texto-apoio"
              style={{ top: px(i * 60) }}
            >
              {`${(de + i) % 24}h`}
            </span>
          ))}
        </div>
      </div>
      {/* As linhas passam por cima da cor de hoje e por baixo dos blocos. */}
      <div aria-hidden="true" className="absolute top-[84px] right-[3px] left-[52px] z-1">
        {horas.map((i) => (
          <div key={i} className="absolute inset-x-0 h-px bg-linha" style={{ top: px(i * 60) }} />
        ))}
      </div>
      {dias.map(({ dia, itens }) => {
        const ehHoje = dia === hoje;
        const { semana, numero } = diaCurto(dia);
        return (
          <section key={dia} className={`min-w-0 flex-1 pb-(--espaco-24) ${ehHoje ? "bg-hoje" : ""}`}>
            <h2
              aria-current={ehHoje ? "date" : undefined}
              className={`h-[84px] px-(--espaco-12) pt-(--espaco-12) ${ehHoje ? "text-destaque-texto" : ""}`}
            >
              <span className={`block texto-rotulo-forte ${ehHoje ? "" : "text-texto-apoio"}`}>
                {semana}
              </span>
              <span className="block texto-titulo-destaque">{numero}</span>
            </h2>
            <div className="relative" style={{ height: altura }}>
              <ul className="absolute inset-y-0 right-1 left-1 z-2">
                {itens.map(({ bloco, inicio, duracao, coluna, colunas, sobreposicao }) => (
                  <li
                    key={bloco.id}
                    className={`absolute ${sobreposicao === "por_cima" ? "z-1" : ""}`}
                    style={{
                      top: px(inicio - de * 60) + 2,
                      height: px(duracao) - 4,
                      left: `calc(${(coluna / colunas) * 100}% + ${coluna ? 2 : 0}px)`,
                      width: `calc(${100 / colunas}% - ${coluna ? 2 : 0}px)`,
                    }}
                  >
                    <BlocoSemana
                      href={endereco({ bloco: bloco.id })}
                      scroll={false}
                      tipo={escreverLiberado(bloco) ? "dispensado" : bloco.unicaCoisa ? "unica" : bloco.tipo}
                      titulo={bloco.titulo}
                      horario={
                        escreverLiberado(bloco) ??
                        `${horaDe(bloco.inicio)} às ${horaDe(bloco.termino)}`
                      }
                      altura={duracao < 55 ? "baixa" : duracao < 90 || sobreposicao ? "normal" : "alta"}
                      textoNoFim={sobreposicao === "embaixo_texto_no_fim"}
                      emConflito={emConflito.has(bloco.id)}
                      className="h-full"
                    />
                  </li>
                ))}
              </ul>
              {ehHoje && mostraMarca && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-3 h-0.5 -translate-y-1/2 bg-escuro"
                  style={{ top: px(marca) }}
                >
                  <span className="absolute -top-1 -left-[5px] size-2.5 rounded-circulo bg-escuro" />
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
