import { Suspense } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { db } from "@/db";
import { verAgenda } from "@/lib/agenda";
import { verObjetivo } from "@/lib/objetivos";
import { listarAcoes, listarMotivosFrequentes } from "@/lib/resultados";
import { listarRotinas } from "@/lib/rotinas";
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
  const [resultado, acoes, rotinas, objetivo, motivosFrequentes] = await Promise.all([
    verAgenda(db, usuario.id),
    listarAcoes(db, usuario.id),
    listarRotinas(db, usuario.id),
    verObjetivo(db, usuario.id),
    listarMotivosFrequentes(db, usuario.id),
  ]);
  if (resultado.situacao !== "ok") return null;
  const { hoje, vespera, dias } = resultado.agenda;
  return (
    <TelaHoje
      dia={hoje}
      blocos={[...vespera, ...dias[0].blocos]}
      acoes={acoes}
      // Só o que a tela usa vai para o navegador.
      rotinas={rotinas.map(({ id, objetivoId }) => ({ id, objetivoId }))}
      objetivo={objetivo}
      motivosFrequentes={motivosFrequentes}
      carregadaEm={new Date()}
    />
  );
}
