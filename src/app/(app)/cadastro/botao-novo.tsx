"use client";

import { usePathname, useRouter } from "next/navigation";

import { Botao } from "@/components/botao";
import { BotaoIcone } from "@/components/botao-icone";

/** Abre o cadastro por cima da tela atual. */
export function BotaoNovo() {
  const router = useRouter();
  const caminho = usePathname();
  const abrir = () => router.push(`${caminho}?novo`, { scroll: false });
  return (
    <>
      <BotaoIcone
        icone="mais"
        rotulo="Novo bloco"
        tom="escuro"
        tamanho="grande"
        onClick={abrir}
        className="lg:hidden"
      />
      <Botao icone="mais" onClick={abrir} className="max-lg:hidden">
        Novo bloco
      </Botao>
    </>
  );
}
