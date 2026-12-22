/** A chama da marca, que também acompanha A Única Coisa. */
export function Chama({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`size-(--tamanho-icone) ${className}`}>
      <path d="M12 2c4 4 6 7 6 11a6 6 0 0 1-12 0c0-4 2-7 6-11Z" />
    </svg>
  );
}

// O texto herda a cor de onde a marca está: serve para o fundo claro e o escuro.
export function Marca() {
  return (
    <div className="flex h-8 items-center gap-(--espaco-12)">
      <Chama className="fill-destaque" />
      <span className="texto-titulo-secao">Firekeeper</span>
    </div>
  );
}
