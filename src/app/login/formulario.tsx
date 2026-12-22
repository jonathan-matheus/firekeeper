"use client";

import { useState, type SubmitEvent } from "react";

import { Botao } from "@/components/botao";
import { Campo } from "@/components/campo";

export function Formulario() {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);
    setEnviando(true);

    try {
      const resposta = await fetch("/api/sessao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: dados.get("email"), senha: dados.get("senha") }),
      });
      if (resposta.ok) {
        window.location.replace("/");
        return;
      }
      setErro((await resposta.json()).erro.mensagem);
    } catch {
      setErro("Não foi possível entrar agora. Confira a conexão e tente de novo.");
    }
    formulario.querySelector<HTMLInputElement>("#senha")!.value = "";
    setEnviando(false);
  }

  return (
    // method="post": se alguém enviar antes de o JavaScript carregar, a senha não
    // vai parar no endereço da página.
    <form method="post" onSubmit={entrar} className="mt-(--espaco-32) flex flex-col">
      <Campo
        id="email"
        name="email"
        rotulo="E-mail"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        required
      />
      <Campo
        id="senha"
        name="senha"
        rotulo="Senha"
        type="password"
        autoComplete="current-password"
        required
        erro={erro}
        className="mt-(--espaco-16)"
      />
      <Botao type="submit" tamanho="grande" disabled={enviando} className="mt-(--espaco-20)">
        {enviando ? "Entrando…" : "Entrar"}
      </Botao>
    </form>
  );
}
