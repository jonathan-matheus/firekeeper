import { Suspense } from "react";

import { exigirUsuario } from "@/lib/sessao-atual";

import { Cabecalho } from "./cabecalho";

/** Ocupa o lugar de uma tela ainda não construída. Some quando a última for feita. */
export function TelaProvisoria({ titulo }: { titulo: string }) {
  return (
    <>
      <Cabecalho titulo={titulo} />
      <Suspense>
        <Texto />
      </Suspense>
    </>
  );
}

async function Texto() {
  await exigirUsuario();
  return <p className="texto-corpo-normal text-texto-apoio">Esta tela ainda não foi construída.</p>;
}
