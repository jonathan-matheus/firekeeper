const TIPOS = {
  unica: { nome: "A Única Coisa", cor: "bg-destaque text-texto" },
  rotina: { nome: "Rotina", cor: "bg-rotina text-texto" },
  compromisso: { nome: "Compromisso", cor: "bg-escuro text-texto-invertido" },
};

/** O tipo do bloco, no alto do detalhe. */
export function Etiqueta({ tipo }: { tipo: keyof typeof TIPOS }) {
  const { nome, cor } = TIPOS[tipo];
  return (
    <span className={`inline-flex h-[30px] items-center rounded-circulo px-3.5 texto-legenda-forte ${cor}`}>
      {nome}
    </span>
  );
}
