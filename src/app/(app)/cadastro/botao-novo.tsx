"use client";

import { usePathname, useRouter } from "next/navigation";

import { Botao } from "@/components/botao";
import { BotaoIcone } from "@/components/botao-icone";
import { montarEndereco } from "@/lib/endereco";

/** Abre o cadastro por cima da tela atual. */
export function BotaoNovo() {
  const router = useRouter();
  const caminho = usePathname();
  // Lê o endereço só ao tocar: assim o botão não precisa de um <Suspense>.
  const abrir = () =>
    router.push(montarEndereco(caminho, new URLSearchParams(window.location.search), { novo: "" }), {
      scroll: false,
    });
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
