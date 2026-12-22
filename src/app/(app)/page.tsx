import { Suspense } from "react";

import { BotaoSair } from "@/components/botao-sair";
import { Cabecalho } from "@/components/cabecalho";
import { exigirUsuario } from "@/lib/sessao-atual";

// Provisória: a linha do tempo, o cronômetro e A Única Coisa entram na Parte 3.
export default function Hoje() {
  return (
    <>
      <Cabecalho titulo="Hoje" />
      <Suspense>
        <Conta />
      </Suspense>
    </>
  );
}

async function Conta() {
  const usuario = await exigirUsuario();
  return (
    <div className="flex flex-col items-start gap-(--espaco-16)">
      <p className="texto-corpo-normal">Você entrou como {usuario.email}.</p>
      <BotaoSair />
    </div>
  );
}
