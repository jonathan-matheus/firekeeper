import type { ReactNode } from "react";

/** Mensagem curta depois de uma ação, com um botão pequeno opcional ("Desfazer"). */
export function Aviso({ mensagem, acao }: { mensagem: string; acao?: ReactNode }) {
  return (
    <div
      role="status"
      className="flex min-h-14 items-center justify-between gap-(--espaco-12) rounded-grande bg-escuro py-(--espaco-8) pr-(--espaco-8) pl-[18px] text-texto-invertido"
    >
      <p className="texto-rotulo-forte">{mensagem}</p>
      {acao}
    </div>
  );
}
