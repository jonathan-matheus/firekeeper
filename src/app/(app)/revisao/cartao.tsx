import type { ReactNode } from "react";

/** Os quatro cartões da tela têm a mesma moldura. */
export function Cartao({
  titulo,
  apoio,
  children,
}: {
  titulo: string;
  apoio?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-cartao bg-superficie p-(--espaco-24)">
      <h2 className="texto-titulo-secao">{titulo}</h2>
      {apoio && <p className="mt-0.5 texto-legenda-normal text-texto-apoio">{apoio}</p>}
      {children}
    </section>
  );
}
