"use client";

import { useState } from "react";

export function BotaoSair() {
  const [falhou, setFalhou] = useState(false);

  async function sair() {
    const resposta = await fetch("/api/sessao", { method: "DELETE" }).catch(() => null);
    // Recarrega a página toda, para não sobrar nada da conta na memória.
    if (resposta?.ok) window.location.replace("/login");
    else setFalhou(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={sair}
        className="h-11 cursor-pointer rounded-2xl border-2 border-borda bg-superficie px-5 font-bold"
      >
        Sair
      </button>
      {falhou && (
        <p role="alert" className="text-sm font-bold text-destaque-texto">
          Não foi possível sair. Tente de novo.
        </p>
      )}
    </>
  );
}
