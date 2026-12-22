import { Suspense } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { db } from "@/db";
import { verAgenda } from "@/lib/agenda";
import { listarAcoes } from "@/lib/resultados";
import { exigirUsuario } from "@/lib/sessao-atual";

import { TelaHoje } from "./hoje/tela-hoje";

export default function Hoje() {
  return (
    // O apoio vazio guarda o lugar da data.
    <Suspense fallback={<Cabecalho titulo="Hoje" apoio={"\u00a0"} />}>
      <Dia />
    </Suspense>
  );
}

async function Dia() {
  const usuario = await exigirUsuario();
  const [resultado, acoes] = await Promise.all([
    verAgenda(db, usuario.id),
    listarAcoes(db, usuario.id),
  ]);
  if (resultado.situacao !== "ok") return null;
  const { hoje, vespera, dias } = resultado.agenda;
  return (
    <TelaHoje
      dia={hoje}
      blocos={[...vespera, ...dias[0].blocos]}
      acoes={acoes}
      carregadaEm={new Date()}
    />
  );
}
