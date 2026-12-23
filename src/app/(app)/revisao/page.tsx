import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { db } from "@/db";
import { dia as lerDia } from "@/lib/campos";
import { verRevisao } from "@/lib/revisao";
import { exigirUsuario } from "@/lib/sessao-atual";

import { TelaRevisao, TITULO } from "./tela-revisao";

export default function Revisao({ searchParams }: PageProps<"/revisao">) {
  return (
    // O apoio vazio guarda o lugar das datas.
    <Suspense fallback={<Cabecalho titulo={TITULO} apoio={"\u00a0"} />}>
      <Numeros searchParams={searchParams} />
    </Suspense>
  );
}

async function Numeros({ searchParams }: Pick<PageProps<"/revisao">, "searchParams">) {
  const usuario = await exigirUsuario();
  // Um dia que não existe vale como a semana passada.
  const dia = lerDia((await searchParams).semana) ?? undefined;
  const resultado = await verRevisao(db, usuario.id, { dia });
  if (resultado.situacao !== "ok") redirect("/revisao");
  return <TelaRevisao revisao={resultado.revisao} />;
}
