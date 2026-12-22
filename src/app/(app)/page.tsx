import { Suspense } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { exigirUsuario } from "@/lib/sessao-atual";

import { BotaoNovo } from "./cadastro/botao-novo";

// Provisória: a linha do tempo, o cronômetro e A Única Coisa entram na Parte 3.
export default function Hoje() {
  return (
    <>
      <Cabecalho titulo="Hoje" acoes={<BotaoNovo />} />
      <Suspense>
        <Conta />
      </Suspense>
    </>
  );
}

async function Conta() {
  const usuario = await exigirUsuario();
  return <p className="texto-corpo-normal">Você entrou como {usuario.email}.</p>;
}
