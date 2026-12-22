import { Icone } from "./icones";

const ESTADOS = {
  pendente: { nome: "Pendente", classe: "border-(length:--borda-media) border-borda" },
  feito: { nome: "Feito", classe: "bg-destaque text-texto" },
  parcial: {
    nome: "Parcial",
    classe: "border-(length:--borda-forte) border-destaque bg-rotina",
  },
  nao_feito: { nome: "Não feito", classe: "bg-escuro text-texto-invertido" },
};

export type NomeDoEstado = keyof typeof ESTADOS;

/** O resultado de um bloco. O nome serve para trocar "Feito" por "Realizado", por exemplo. */
export function Estado({ estado, nome }: { estado: NomeDoEstado; nome?: string }) {
  return (
    <span
      role="img"
      aria-label={nome ?? ESTADOS[estado].nome}
      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-circulo ${ESTADOS[estado].classe}`}
    >
      {estado === "feito" && <Icone nome="feito" />}
      {estado === "nao_feito" && <Icone nome="fechar" />}
    </span>
  );
}
