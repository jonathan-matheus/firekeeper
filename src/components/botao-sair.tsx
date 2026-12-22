"use client";

import { useState } from "react";

import { Botao } from "./botao";

export function BotaoSair() {
  const [falhou, setFalhou] = useState(false);

  async function sair() {
    const resposta = await fetch("/api/sessao", { method: "DELETE" }).catch(() => null);
    // Recarrega a página toda, para não sobrar nada da conta na memória.
    if (resposta?.ok) window.location.replace("/login");
    else setFalhou(true);
  }

  return (
    <div className="flex flex-col items-start gap-(--espaco-8)">
      <Botao tipo="secundario" onClick={sair}>
        Sair
      </Botao>
      {falhou && (
        <p role="alert" className="texto-rotulo-forte text-destaque-texto">
          Não foi possível sair. Tente de novo.
        </p>
      )}
    </div>
  );
}
