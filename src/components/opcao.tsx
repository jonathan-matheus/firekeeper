import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"button">, "aria-pressed"> & { escolhida: boolean };

/** Uma escolha entre várias, como o motivo de um bloco não feito. */
export function Opcao({ escolhida, className = "", ...resto }: Props) {
  return (
    <button
      type="button"
      aria-pressed={escolhida}
      className={`inline-flex h-11 min-w-0 cursor-pointer items-center justify-center rounded-grande border-(length:--borda-media) px-(--espaco-16) texto-rotulo-forte ${escolhida ? "border-destaque bg-destaque" : "border-linha"} ${className}`}
      {...resto}
    />
  );
}
