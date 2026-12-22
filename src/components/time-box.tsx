/** Quanto o bloco dura, calculado pelo início e pelo término. */
export function TimeBox({ duracao, className = "" }: { duracao: string; className?: string }) {
  return (
    <div className={`flex flex-col gap-(--espaco-4) ${className}`}>
      <span className="texto-rotulo-forte text-texto-apoio">Time box</span>
      <output className="flex h-(--tamanho-toque) items-center justify-center rounded-grande bg-rotina texto-corpo-forte">
        {duracao}
      </output>
    </div>
  );
}
