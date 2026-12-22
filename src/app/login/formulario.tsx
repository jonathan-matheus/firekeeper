"use client";

import { useState, type SubmitEvent } from "react";

const CAMPO =
  "h-12 w-full rounded-2xl border-2 bg-superficie px-3.5 text-base font-medium outline-none focus:border-destaque";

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
    <form method="post" onSubmit={entrar} className="mt-8 flex flex-col">
      <label htmlFor="email" className="text-sm leading-[1.3] font-bold text-texto-apoio">
        E-mail
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        required
        className={`${CAMPO} mt-1 border-borda`}
      />

      <label htmlFor="senha" className="mt-4 text-sm leading-[1.3] font-bold text-texto-apoio">
        Senha
      </label>
      <input
        id="senha"
        name="senha"
        type="password"
        autoComplete="current-password"
        required
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? "erro-login" : undefined}
        className={`${CAMPO} mt-1 ${erro ? "border-destaque" : "border-borda"}`}
      />

      {erro && (
        <p
          id="erro-login"
          role="alert"
          className="mt-2.5 text-sm leading-[1.3] font-bold text-destaque-texto"
        >
          {erro}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="mt-5 h-[54px] w-full cursor-pointer rounded-2xl bg-escuro text-base font-bold text-texto-invertido outline-offset-2 outline-destaque focus-visible:outline-2 disabled:cursor-default disabled:opacity-70"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
