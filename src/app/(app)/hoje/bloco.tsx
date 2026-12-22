import Link from "next/link";
import type { ReactNode } from "react";

import { escreverHora, noFuso } from "@/lib/horario";

/** O que a tela Hoje usa de um bloco da agenda. */
export type BlocoDoDia = {
  id: string;
  tipo: "rotina" | "compromisso";
  rotinaId: string | null;
  compromissoId: string | null;
  /** O dia em que começa. */
  dia: string;
  inicio: Date;
  termino: Date;
  titulo: string;
  unicaCoisa: boolean;
  dispensado: boolean;
};

export const horaDe = (momento: Date) => escreverHora(noFuso(momento).hora);

export const nomeDoTipo = (bloco: BlocoDoDia) =>
  bloco.unicaCoisa ? "A Única Coisa" : bloco.tipo === "rotina" ? "Rotina" : "Compromisso";

/**
 * Leva à edição, até existir o detalhe do bloco. Se a rotina ou o compromisso
 * foi excluído, só resta o histórico, sem ter para onde ir.
 */
export function LinkDoBloco({
  bloco,
  className,
  children,
}: {
  bloco: BlocoDoDia;
  className: string;
  children: ReactNode;
}) {
  const busca = bloco.rotinaId
    ? `?rotina=${bloco.rotinaId}`
    : bloco.compromissoId && `?compromisso=${bloco.compromissoId}`;
  if (!busca) return <div className={className}>{children}</div>;
  return (
    <Link href={`/${busca}`} scroll={false} className={className}>
      {children}
    </Link>
  );
}
