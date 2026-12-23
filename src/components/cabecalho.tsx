import type { ReactNode } from "react";

/** O topo de cada tela: a linha de apoio (a data, por exemplo), o título e as ações. */
export function Cabecalho({
  titulo,
  apoio,
  aoLado,
  acoes,
}: {
  /** Pode variar entre o celular e o PC. */
  titulo: ReactNode;
  apoio?: ReactNode;
  /** No PC, fica junto do título. No celular, junto das ações. */
  aoLado?: ReactNode;
  acoes?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-(--espaco-12)">
      <div className="min-w-0">
        {apoio && <p className="texto-rotulo-normal text-texto-apoio">{apoio}</p>}
        <h1 className="texto-titulo-tela lg:texto-titulo-pagina">{titulo}</h1>
      </div>
      {aoLado && (
        <div className="flex items-center max-lg:ml-auto lg:ml-(--espaco-8) lg:gap-11 lg:self-end">
          {aoLado}
        </div>
      )}
      {acoes && <div className={`flex shrink-0 items-center gap-1.5 ${aoLado ? "lg:ml-auto" : "ml-auto"}`}>{acoes}</div>}
    </header>
  );
}
