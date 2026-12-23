import { Suspense } from "react";

import { Cabecalho } from "@/components/cabecalho";
import { db } from "@/db";
import { verAgenda } from "@/lib/agenda";
import { somarDias } from "@/lib/horario";
import { verObjetivo } from "@/lib/objetivos";
import { exigirUsuario } from "@/lib/sessao-atual";
import { acharFoco } from "@/lib/textos-objetivo";

import { TelaObjetivos } from "./tela-objetivos";

export default function Objetivos() {
  return (
    <Suspense fallback={<Cabecalho titulo="Objetivos" apoio="A Única Coisa" />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const usuario = await exigirUsuario();
  const [objetivo, agenda] = await Promise.all([
    verObjetivo(db, usuario.id),
    verAgenda(db, usuario.id),
  ]);
  if (agenda.situacao !== "ok") return null;
  const { hoje, dias } = agenda.agenda;

  let foco = acharFoco(dias[0].blocos, new Date());
  if (objetivo && !foco) {
    // A de hoje já foi, ou não existe: a pergunta passa a ser a de amanhã.
    const amanha = await verAgenda(db, usuario.id, { dia: somarDias(hoje, 1) });
    if (amanha.situacao === "ok") foco = acharFoco(amanha.agenda.dias[0].blocos, new Date());
  }
  return <TelaObjetivos objetivo={objetivo} foco={foco} hoje={hoje} />;
}
