"use client";

import { NOMES_DOS_DIAS, ORDEM_DA_SEMANA } from "@/lib/horario";

import { MensagemDeErro } from "./campo";

type Props = {
  /** De 0, domingo, a 6, sábado. */
  dias: number[];
  aoMudar: (dias: number[]) => void;
  erro?: string;
};

/** Em quais dias da semana a rotina acontece. */
export function DiasDaSemana({ dias, aoMudar, erro }: Props) {
  const alternar = (dia: number) =>
    aoMudar(dias.includes(dia) ? dias.filter((d) => d !== dia) : [...dias, dia].sort());

  return (
    <fieldset aria-describedby={erro ? "dias-erro" : undefined}>
      <legend className="mb-(--espaco-4) texto-rotulo-forte text-texto-apoio">Dias</legend>
      <div className="flex gap-1.5">
        {ORDEM_DA_SEMANA.map((dia) => {
          const marcado = dias.includes(dia);
          return (
            <button
              key={dia}
              type="button"
              aria-label={NOMES_DOS_DIAS[dia]}
              aria-pressed={marcado}
              onClick={() => alternar(dia)}
              className={`h-[46px] flex-1 cursor-pointer rounded-grande border-(length:--borda-media) texto-corpo-forte ${marcado ? "border-destaque bg-destaque" : erro ? "border-destaque bg-superficie" : "border-borda bg-superficie"}`}
            >
              {NOMES_DOS_DIAS[dia][0].toUpperCase()}
            </button>
          );
        })}
      </div>
      {erro && (
        <div className="mt-(--espaco-4)">
          <MensagemDeErro id="dias-erro">{erro}</MensagemDeErro>
        </div>
      )}
    </fieldset>
  );
}
