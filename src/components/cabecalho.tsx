import type { ReactNode } from "react";

/** O topo de cada tela: a linha de apoio (a data, por exemplo), o título e as ações. */
export function Cabecalho({
  titulo,
  apoio,
  acoes,
}: {
  titulo: string;
  apoio?: ReactNode;
  acoes?: ReactNode;
}) {
  return (
    <header className="flex items-center justify-between gap-(--espaco-12)">
      <div className="min-w-0">
        {apoio && <p className="texto-rotulo-normal text-texto-apoio">{apoio}</p>}
        <h1 className="texto-titulo-tela lg:texto-titulo-pagina">{titulo}</h1>
      </div>
      {acoes && <div className="flex shrink-0 items-center gap-1.5">{acoes}</div>}
    </header>
  );
}
