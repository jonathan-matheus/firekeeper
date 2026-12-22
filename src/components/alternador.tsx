"use client";

type Props<Valor extends string> = {
  /** O que está sendo escolhido. Só o leitor de tela mostra. */
  rotulo: string;
  opcoes: readonly { valor: Valor; nome: string }[];
  escolhida: Valor;
  aoMudar: (valor: Valor) => void;
};

/** Escolha entre duas opções que mudam o resto da tela. */
export function Alternador<Valor extends string>({
  rotulo,
  opcoes,
  escolhida,
  aoMudar,
}: Props<Valor>) {
  return (
    <div
      role="group"
      aria-label={rotulo}
      className="flex h-(--tamanho-toque) shrink-0 rounded-grande bg-linha p-(--espaco-4)"
    >
      {opcoes.map(({ valor, nome }) => (
        <button
          key={valor}
          type="button"
          aria-pressed={valor === escolhida}
          onClick={() => aoMudar(valor)}
          className={`flex-1 cursor-pointer rounded-medio texto-rotulo-forte ${valor === escolhida ? "bg-escuro text-texto-invertido" : ""}`}
        >
          {nome}
        </button>
      ))}
    </div>
  );
}
