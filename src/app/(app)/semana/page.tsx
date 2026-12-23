import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { db } from "@/db";
import { verAgenda } from "@/lib/agenda";
import { dia as lerDia } from "@/lib/campos";
import { listarMotivosFrequentes } from "@/lib/resultados";
import { exigirUsuario } from "@/lib/sessao-atual";

import { TelaSemana } from "./tela-semana";

export default function Semana({ searchParams }: PageProps<"/semana">) {
  return (
    // O apoio vazio guarda o lugar das datas.
    <Suspense fallback={<Cabecalho titulo="Semana" apoio={"\u00a0"} />}>
      <Dias searchParams={searchParams} />
    </Suspense>
  );
}

async function Dias({ searchParams }: Pick<PageProps<"/semana">, "searchParams">) {
  const usuario = await exigirUsuario();
  // Um dia que não existe vale como hoje.
  const dia = lerDia((await searchParams).dia) ?? undefined;
  const [resultado, motivosFrequentes] = await Promise.all([
    verAgenda(db, usuario.id, { dia, semana: true }),
    listarMotivosFrequentes(db, usuario.id),
  ]);
  if (resultado.situacao !== "ok") redirect("/semana");
  return (
    <TelaSemana
      agenda={resultado.agenda}
      motivosFrequentes={motivosFrequentes}
      carregadaEm={new Date()}
    />
  );
}
