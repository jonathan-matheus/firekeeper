import type { Revisao } from "@/lib/revisao";
import { escreverDiferenca, escreverNotas } from "@/lib/textos-revisao";

import { Cartao } from "./cartao";

export function Cumprido({ revisao }: { revisao: Revisao }) {
  const { hoje, ate, cumprido, anterior, dispensados, unicaCoisa, rotinas, compromissos } = revisao;
  const partes = [
    { nome: "Feito", quantos: cumprido.feitos, cor: "bg-destaque" },
    { nome: "Parcial", quantos: cumprido.parciais, cor: "bg-rotina" },
    { nome: "Não feito", quantos: cumprido.naoFeitos, cor: "bg-escuro" },
  ];
  const diferenca = anterior.diferenca === null ? null : escreverDiferenca(anterior.diferenca);
  const notas = escreverNotas({ dispensados, semResultado: cumprido.semResultado }).join(" ");
  const deTotal = ({ feitos, total }: { feitos: number; total: number }) =>
    total ? `${feitos} de ${total}` : "–";

  return (
    <Cartao titulo="Cumprido">
      <div className="mt-1.5 flex items-center gap-(--espaco-12)">
        <p className="texto-relogio">{cumprido.percentual}%</p>
        <div>
          {anterior.diferenca !== null && (
            <p className="texto-legenda-forte text-destaque-texto">
              {diferenca ? (
                <>
                  {diferenca}
                  <span className="max-lg:hidden"> que a semana anterior</span>
                </>
              ) : (
                "Igual à semana anterior"
              )}
            </p>
          )}
          <p className="mt-(--espaco-4) texto-rotulo-normal text-texto-apoio">
            {hoje <= ate ? "dos blocos até agora" : "dos blocos da semana"}
          </p>
        </div>
      </div>

      {/* Os números estão na legenda. O que sobra, na cor do trilho, é o que ficou sem resultado. */}
      <div aria-hidden="true" className="mt-(--espaco-16) flex h-3 gap-(--espaco-4)">
        {[...partes, { nome: "Sem resultado", quantos: cumprido.semResultado, cor: "bg-linha" }]
          .filter((parte) => parte.quantos)
          .map((parte) => (
            <span
              key={parte.nome}
              className={`min-w-1 basis-0 rounded-pequeno ${parte.cor}`}
              style={{ flexGrow: parte.quantos }}
            />
          ))}
      </div>
      <ul className="mt-(--espaco-12) flex flex-wrap gap-x-(--espaco-24) gap-y-(--espaco-4) lg:gap-x-(--espaco-32)">
        {partes.map((parte) => (
          <li key={parte.nome} className="flex items-center gap-1.5 texto-rotulo-forte">
            <span aria-hidden="true" className={`size-3 rounded-pequeno ${parte.cor}`} />
            {`${parte.nome} ${parte.quantos}`}
          </li>
        ))}
      </ul>
      {(notas || anterior.percentual !== null) && (
        <p className={`mt-(--espaco-8) texto-legenda-normal text-texto-apoio ${notas ? "" : "lg:hidden"}`}>
          {anterior.percentual !== null && (
            <span className="lg:hidden">{`Semana anterior: ${anterior.percentual}%. `}</span>
          )}
          {notas}
        </p>
      )}

      <dl className="mt-auto grid grid-cols-[auto_auto_auto] justify-between gap-(--espaco-8) lg:grid-cols-3 pt-(--espaco-24)">
        <div className="col-span-3 mb-(--espaco-8) h-px bg-linha" aria-hidden="true" />
        <Numero nome="A Única Coisa">
          {unicaCoisa.total
            ? `${deTotal(unicaCoisa)} ${unicaCoisa.total === 1 ? "dia" : "dias"}`
            : "–"}
        </Numero>
        <Numero nome="Rotinas">{deTotal(rotinas)}</Numero>
        <Numero nome="Compromissos">{deTotal(compromissos)}</Numero>
      </dl>
    </Cartao>
  );
}

function Numero({ nome, children }: { nome: string; children: string }) {
  return (
    <div>
      <dt className="texto-legenda-normal text-texto-apoio">{nome}</dt>
      <dd className="mt-(--espaco-4) texto-corpo-forte">{children}</dd>
    </div>
  );
}
