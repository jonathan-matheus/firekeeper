import type { Revisao } from "@/lib/revisao";
import { NOMES_MOTIVO } from "@/lib/textos-resultado";
import { escreverLeitura, escreverVezes } from "@/lib/textos-revisao";

import { Cartao } from "./cartao";

export function Motivos({ motivos }: Pick<Revisao, "motivos">) {
  const registros = motivos.reduce((soma, m) => soma + m.vezes, 0);
  const leitura = escreverLeitura(motivos);
  return (
    <Cartao
      titulo="Motivos mais comuns"
      apoio={
        registros
          ? `${registros} ${registros === 1 ? "registro" : "registros"} em parciais, não feitos e faltas`
          : "Nenhum motivo registrado nesta semana."
      }
    >
      {!!registros && (
        <ol className="mt-(--espaco-20) flex flex-col gap-(--espaco-16)">
          {motivos.map(({ motivo, vezes }, i) => (
            <li key={motivo}>
              <p className="flex justify-between gap-(--espaco-12)">
                <span className="texto-rotulo-forte">{NOMES_MOTIVO[motivo]}</span>
                <span className="texto-legenda-normal text-texto-apoio">{escreverVezes(vezes)}</span>
              </p>
              <div aria-hidden="true" className="mt-[5px] h-2 rounded-pequeno bg-linha">
                <div
                  className={`h-full rounded-pequeno ${i === 0 ? "bg-destaque" : "bg-borda"}`}
                  style={{ width: `${(vezes / motivos[0].vezes) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
      {leitura && (
        <p className="mt-(--espaco-24) rounded-grande bg-hoje px-(--espaco-16) py-(--espaco-12) texto-rotulo-normal">
          {leitura}
        </p>
      )}
    </Cartao>
  );
}
