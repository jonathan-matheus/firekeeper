import Link from "next/link";
import type { ReactNode } from "react";

import type { Motivo, Resultado } from "@/lib/campos-resultado";
import { escreverHora, noFuso } from "@/lib/horario";

import { useEndereco } from "../use-endereco";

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
  descricao: string;
  local: string;
  pessoas: string[];
  unicaCoisa: boolean;
  dispensado: boolean;
  resultado: Resultado | null;
  /** Só existem quando algo deu errado, e o texto pode faltar. */
  motivo: Motivo | null;
  motivoTexto: string | null;
  acao: string | null;
};

export const horaDe = (momento: Date) => escreverHora(noFuso(momento).hora);

export const nomeDoTipo = (bloco: BlocoDoDia) =>
  bloco.unicaCoisa ? "A Única Coisa" : bloco.tipo === "rotina" ? "Rotina" : "Compromisso";

/**
 * Abre o detalhe. A área de toque cobre o cartão ou a linha inteira, que
 * precisa ser "relative", sem envolver o botão "Entrar": um link não pode
 * ficar dentro de outro.
 */
export function LinkDoBloco({
  bloco,
  className = "",
  children,
}: {
  bloco: BlocoDoDia;
  className?: string;
  children: ReactNode;
}) {
  const endereco = useEndereco();
  return (
    <Link
      href={endereco({ bloco: bloco.id })}
      scroll={false}
      className={`after:absolute after:inset-0 ${className}`}
    >
      {children}
    </Link>
  );
}
