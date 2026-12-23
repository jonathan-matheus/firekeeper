import { diaCurto } from "@/lib/horario";
import type { Revisao } from "@/lib/revisao";

import { Cartao } from "./cartao";

/** Daqui para cima, a barra fica em destaque. */
const BOM_DIA = 80;

export function DiaADia({ dias }: Pick<Revisao, "dias">) {
  return (
    <Cartao titulo="Dia a dia">
      <ol className="mt-auto flex pt-(--espaco-20)">
        {dias.map(({ dia, percentual }) => (
          <li key={dia} className="flex min-w-0 flex-1 flex-col-reverse items-center">
            <span className="mt-2.5 texto-legenda-normal text-texto-apoio">
              {diaCurto(dia).semana}
            </span>
            <span className="flex h-[96px] w-full flex-col items-center justify-end border-b-(length:--borda-fina) border-linha lg:h-[176px]">
              <span className="texto-legenda-forte text-texto-apoio">
                {percentual === null ? "–" : `${percentual}%`}
              </span>
              {/* A altura toda menos o lugar do número. */}
              <span
                aria-hidden="true"
                className={`mt-[5px] w-[27px] shrink-0 rounded-medio lg:w-10 ${(percentual ?? 0) >= BOM_DIA ? "bg-destaque" : "bg-rotina"}`}
                style={{ height: `calc((100% - 22px) * ${(percentual ?? 0) / 100})` }}
              />
            </span>
          </li>
        ))}
      </ol>
    </Cartao>
  );
}
