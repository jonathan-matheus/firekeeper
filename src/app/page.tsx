import { Suspense } from "react";

import { BotaoSair } from "@/components/botao-sair";
import { exigirUsuario } from "@/lib/sessao-atual";

// Página provisória, até a tela Hoje existir.
export default function Inicio() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-5 text-center">
      <h1 className="text-[32px] font-extrabold tracking-[-0.5px]">Firekeeper</h1>
      <Suspense>
        <Conta />
      </Suspense>
    </main>
  );
}

async function Conta() {
  const usuario = await exigirUsuario();
  return (
    <>
      <p>Você entrou como {usuario.email}.</p>
      <BotaoSair />
    </>
  );
}
