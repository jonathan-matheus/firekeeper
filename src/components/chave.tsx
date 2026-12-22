"use client";

type Props = {
  ligada: boolean;
  aoMudar: (ligada: boolean) => void;
  /** O que a chave liga. Se já há um texto ao lado, use o mesmo. */
  rotulo: string;
};

export function Chave({ ligada, aoMudar, rotulo }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligada}
      aria-label={rotulo}
      onClick={() => aoMudar(!ligada)}
      // O ::before aumenta a área de toque sem mudar o desenho.
      className={`relative h-[30px] w-[50px] shrink-0 cursor-pointer rounded-circulo transition-colors before:absolute before:-inset-[9px] motion-reduce:transition-none ${ligada ? "bg-destaque" : "bg-borda"}`}
    >
      <span
        className={`absolute top-[3px] left-[3px] size-6 rounded-circulo transition motion-reduce:transition-none ${ligada ? "translate-x-5 bg-escuro" : "bg-superficie"}`}
      />
    </button>
  );
}
