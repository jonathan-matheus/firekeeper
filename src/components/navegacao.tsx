"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { TELAS, telaAtiva } from "@/lib/navegacao";

import { Icone } from "./icones";
import { Marca } from "./marca";

/** Barra de baixo, no celular. Os 20 px finais são a área do gesto de início. */
export function NavegacaoCelular({ className = "" }: { className?: string }) {
  const caminho = usePathname();
  return (
    <nav
      aria-label="Principal"
      className={`flex h-[82px] border-t-(length:--borda-fina) border-linha bg-superficie pt-[5px] pb-(--espaco-20) ${className}`}
    >
      {TELAS.map((tela) => {
        const ativa = telaAtiva(caminho, tela.caminho);
        return (
          <Link
            key={tela.caminho}
            href={tela.caminho}
            aria-current={ativa ? "page" : undefined}
            className={`flex flex-1 flex-col items-center justify-center gap-(--espaco-4) texto-mini ${ativa ? "text-destaque-texto" : "text-texto-apoio"}`}
          >
            <Icone nome={tela.icone} />
            {tela.nome}
          </Link>
        );
      })}
    </nav>
  );
}

/** Menu da esquerda, no PC. */
export function MenuPc({ className = "" }: { className?: string }) {
  const caminho = usePathname();
  return (
    <nav
      aria-label="Principal"
      className={`flex w-[220px] shrink-0 flex-col border-r-(length:--borda-fina) border-linha bg-superficie pt-[35px] pr-[15px] pl-(--espaco-16) ${className}`}
    >
      <div className="pl-1.5">
        <Marca />
      </div>
      <div className="mt-[33px] flex flex-col gap-1.5">
        {TELAS.map((tela) => {
          const ativa = telaAtiva(caminho, tela.caminho);
          return (
            <Link
              key={tela.caminho}
              href={tela.caminho}
              aria-current={ativa ? "page" : undefined}
              className={`flex h-(--tamanho-toque) items-center gap-(--espaco-12) rounded-grande px-(--espaco-12) texto-corpo-forte ${ativa ? "bg-rotina text-destaque-texto" : "text-texto-apoio"}`}
            >
              <Icone nome={tela.icone} />
              {tela.nome}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
