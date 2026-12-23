import { Botao } from "@/components/botao";
import { Estado } from "@/components/estado";
import { Icone } from "@/components/icones";
import type { Passo } from "@/lib/objetivos";

type Props = {
  passos: Passo[];
  /** Enquanto um toque é gravado. */
  parado: boolean;
  aoSomar: (passo: Passo) => void;
  aoDesmarcar: (passo: Passo) => void;
};

/** No celular, o título fica fora do cartão. No PC, dentro. */
export function ListaDePassos({ passos, parado, aoSomar, aoDesmarcar }: Props) {
  // Só ele volta atrás: a fila é desfeita do fim para o começo.
  const ultimoConcluido = passos.findLast((p) => p.situacao === "concluido");
  return (
    <section className="lg:rounded-cartao lg:bg-superficie lg:pt-[22px] lg:pb-(--espaco-16)">
      <h2 className="texto-titulo-secao lg:px-(--espaco-24) lg:pb-(--espaco-16)">Passos até lá</h2>
      <ol className="max-lg:mt-(--espaco-8) max-lg:rounded-cartao max-lg:bg-superficie max-lg:py-(--espaco-4)">
        {passos.map((passo) => (
          <li key={passo.id} className="group flex items-center gap-3.5 pl-[18px]">
            <Marcador situacao={passo.situacao} />
            <div className="flex min-h-[66px] min-w-0 flex-1 items-center gap-(--espaco-12) border-linha py-(--espaco-12) pr-[18px] group-not-last:border-b-(length:--borda-fina) lg:mr-(--espaco-24) lg:min-h-[74px] lg:pr-0">
              <div className="min-w-0 flex-1">
                <p
                  className={`texto-corpo-forte wrap-anywhere ${passo.situacao === "fechado" ? "text-texto-apoio" : ""}`}
                >
                  {passo.titulo}
                </p>
                <p className="mt-0.5 texto-legenda-normal text-texto-apoio">{apoioDo(passo)}</p>
              </div>
              {passo === ultimoConcluido && (
                <Botao
                  tipo="secundario"
                  tamanho="pequeno"
                  aria-label={`Desmarcar ${passo.titulo}`}
                  disabled={parado}
                  onClick={() => aoDesmarcar(passo)}
                >
                  Desmarcar
                </Botao>
              )}
              {passo.situacao === "atual" && (
                <Botao
                  tipo="destaque"
                  tamanho="pequeno"
                  className="w-16"
                  aria-label={`Mais um em ${passo.titulo}`}
                  disabled={parado}
                  onClick={() => aoSomar(passo)}
                >
                  +1
                </Botao>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const apoioDo = ({ situacao, feitos, quantidade }: Passo) =>
  situacao === "concluido"
    ? "Concluído"
    : situacao === "atual"
      ? `${feitos} de ${quantidade}`
      : "Abre quando a atual terminar";

function Marcador({ situacao }: Pick<Passo, "situacao">) {
  if (situacao === "concluido") return <Estado estado="feito" nome="Concluído" />;
  if (situacao === "atual") return <Estado estado="parcial" nome="Passo atual" />;
  return (
    <span className="inline-flex size-7 shrink-0 items-center justify-center text-texto-apoio">
      <Icone nome="trava" />
    </span>
  );
}
