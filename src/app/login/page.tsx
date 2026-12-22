import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Marca } from "@/components/marca";
import { usuarioAtual } from "@/lib/sessao-atual";

import { Formulario } from "./formulario";

export const metadata: Metadata = { title: "Entrar · Firekeeper" };

export default function Login() {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <Suspense>
        <PularSeJaEntrou />
      </Suspense>

      {/* No celular, só a marca. No PC, o painel escuro da esquerda. */}
      <div className="px-(--espaco-20) pt-16 lg:flex lg:w-[44.44%] lg:flex-col lg:justify-between lg:bg-escuro lg:p-16 lg:text-texto-invertido">
        <Marca />
        <div className="hidden pb-[90px] lg:block">
          <p className="texto-relogio">
            Uma coisa
            <br />
            de cada vez.
          </p>
          <p className="mt-(--espaco-24) max-w-[440px] texto-corpo-normal text-texto-invertido-apoio">
            Rotina em blocos de tempo, o motivo quando falha e o objetivo à vista.
          </p>
        </div>
      </div>

      <main className="px-(--espaco-20) pt-[72px] pb-10 lg:flex lg:flex-1 lg:justify-center lg:pt-[210px]">
        <div className="mx-auto w-full max-w-[400px] lg:mx-0">
          <h1 className="texto-titulo-tela">Entrar</h1>
          <p className="mt-(--espaco-4) texto-rotulo-normal text-texto-apoio">
            Use o e-mail e a senha da sua conta.
          </p>
          <Formulario />
          <p className="mt-(--espaco-20) texto-legenda-normal text-texto-apoio">
            Ainda não tem conta? Peça acesso a quem administra o Firekeeper.
          </p>
        </div>
      </main>
    </div>
  );
}

async function PularSeJaEntrou() {
  if (await usuarioAtual()) redirect("/");
  return null;
}
